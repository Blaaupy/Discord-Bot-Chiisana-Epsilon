import { SlashCommandBuilder, PermissionFlagsBits, AttachmentBuilder, EmbedBuilder } from 'discord.js';
import ProgressEntry from '../models/ProgressEntry.js';
import ChannelConfig from '../models/ChannelConfig.js';
import UserPaypal from '../models/UserPaypal.js';
import { formatDate, getMonthRange } from '../utils/date.js';
import { BOT_COLOR } from '../config/constants.js';

export const data = new SlashCommandBuilder()
  .setName('exporter')
  .setDescription('Exporter les données de paiement')
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)

  .addChannelOption(option =>
    option.setName('salon')
      .setDescription('Le salon de la série (optionnel, toutes si non spécifié)')
      .setRequired(false)
  )

  .addNumberOption(option =>
    option.setName('mois')
      .setDescription('Mois à exporter (1-12, optionnel)')
      .setRequired(false)
  )

  .addNumberOption(option =>
    option.setName('annee')
      .setDescription('Année à exporter (optionnel)')
      .setRequired(false)
  );

export async function execute(interaction) {
  const channel = interaction.options.getChannel('salon');
  const month = interaction.options.getNumber('mois');
  const year = interaction.options.getNumber('annee') || new Date().getFullYear();

  const query = {};

  if (channel) {
    // MODIFIÉ: recherche dans le tableau channels
    const config = await ChannelConfig.findOne({ 'channels.channelId': channel.id });
    if (!config) {
      return interaction.reply('❌ Ce salon n\'est pas configuré.');
    }
    query.seriesSlug = config.slug;
  }

  if (month && month >= 1 && month <= 12) {
    const { start, end } = getMonthRange(year, month - 1);
    query.timestamp = { $gte: start, $lt: end };
  }

  const entries = await ProgressEntry.find(query)
    .sort({ seriesSlug: 1, chapterNumber: 1, roleName: 1 });

  if (!entries.length) {
    return interaction.reply('📭 Aucune donnée à exporter pour cette période.');
  }

  // Récupérer les configs pour tous les slugs
  const slugs = [...new Set(entries.map(e => e.seriesSlug))];
  const configs = await ChannelConfig.find({ slug: { $in: slugs } });
  const configMap = new Map(configs.map(c => [c.slug, c]));

  // Récupérer les PayPal
  const userIds = [...new Set(entries.map(e => e.userId))];
  const paypalData = await UserPaypal.find({ userId: { $in: userIds } });
  const paypalMap = new Map(paypalData.map(p => [p.userId, p.paypal]));

  // Générer le CSV
  const headers = ['Série', 'Chapitre', 'Rôle', 'Utilisateur', 'UserID', 'PayPal', 'Tarif', 'Date'];
  const rows = [headers.join(';')];

  for (const entry of entries) {
    const config = configMap.get(entry.seriesSlug);
    const serieName = config ? config.name : 'Inconnu';
    const paypal = paypalMap.get(entry.userId) || 'Non renseigné';

    const row = [
      serieName,
      entry.chapterNumber,
      entry.roleName,
      entry.userName || 'Inconnu',
      entry.userId,
      paypal,
      (entry.rateApplied || 0).toFixed(2),
      formatDate(entry.timestamp)
    ].join(';');

    rows.push(row);
  }

  const csvContent = rows.join('\n');
  const buffer = Buffer.from(csvContent, 'utf-8');
  const filename = month 
    ? `export_${month}-${year}.csv`
    : `export_${new Date().toISOString().slice(0, 10)}.csv`;

  const attachment = new AttachmentBuilder(buffer, { name: filename });

  const totalPay = entries.reduce((sum, e) => sum + (e.rateApplied || 0), 0);

  const embed = new EmbedBuilder()
    .setTitle('📤 Export généré')
    .setDescription(`**${entries.length}** entrée(s) exportée(s)`)
    .addFields(
      { name: '💰 Total', value: `${totalPay.toFixed(2)}€`, inline: true },
      { name: '📁 Fichier', value: filename, inline: true }
    )
    .setColor(BOT_COLOR)
    .setFooter({ text: 'Chiisana Bot' })
    .setTimestamp();

  await interaction.reply({ embeds: [embed], files: [attachment] });
}