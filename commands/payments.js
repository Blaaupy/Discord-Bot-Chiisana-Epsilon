import { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, AttachmentBuilder } from 'discord.js';
import ProgressEntry from '../models/ProgressEntry.js';
import UserPaypal from '../models/UserPaypal.js';
import { getMonthRange, formatMonthLabel } from '../utils/date.js';
import { BOT_COLOR } from '../config/constants.js';

export const data = new SlashCommandBuilder()
  .setName('paiements')
  .setDescription('Voir la liste des paiements à effectuer (Admin)')
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
  .addNumberOption(option =>
    option.setName('mois')
      .setDescription('Mois (1-12, défaut: mois actuel)')
      .setRequired(false)
  )
  .addNumberOption(option =>
    option.setName('annee')
      .setDescription('Année (défaut: année actuelle)')
      .setRequired(false)
  );

export async function execute(interaction) {
  const monthInput = interaction.options.getNumber('mois');
  const yearInput = interaction.options.getNumber('annee');

  const now = new Date();
  const month = monthInput ? Math.max(1, Math.min(12, monthInput)) - 1 : now.getUTCMonth();
  const year = yearInput || now.getUTCFullYear();

  const { start, end } = getMonthRange(year, month);

  // Agréger les paiements par utilisateur
  const stats = await ProgressEntry.aggregate([
    {
      $match: {
        timestamp: { $gte: start, $lt: end }
      }
    },
    {
      $group: {
        _id: "$userId",
        totalPay: { $sum: "$rateApplied" },
        chapters: { $sum: 1 },
        roles: { $push: "$roleName" }
      }
    },
    {
      $sort: { totalPay: -1 }
    }
  ]);

  if (!stats.length) {
    return interaction.reply({
      content: `📭 Aucun paiement à effectuer pour ${formatMonthLabel(year, month)}.`,
      flags: 64
    });
  }

  // Récupérer les PayPal de tous les users
  const userIds = stats.map(s => s._id);
  const paypalData = await UserPaypal.find({ userId: { $in: userIds } });
  const paypalMap = new Map(paypalData.map(p => [p.userId, p.paypal]));

  // Construire la liste pour l'embed
  const lines = [];
  let totalGlobal = 0;

  for (const stat of stats) {
    const paypal = paypalMap.get(stat._id) || '❌ Non renseigné';
    const user = await interaction.client.users.fetch(stat._id).catch(() => null);
    const userName = user ? user.username : 'Utilisateur inconnu';

    lines.push(`**${userName}** — **${stat.totalPay.toFixed(2)}€** (${stat.chapters} chap.)\n📧 ${paypal}`);
    totalGlobal += stat.totalPay;
  }

  // Embed principal
  const embed = new EmbedBuilder()
    .setTitle(`💰 Paiements - ${formatMonthLabel(year, month)}`)
    .setDescription(lines.join('\n\n'))
    .addFields(
      { name: '💵 Total à payer', value: `**${totalGlobal.toFixed(2)}€**`, inline: true },
      { name: '👥 Bénéficiaires', value: `${stats.length}`, inline: true }
    )
    .setColor(BOT_COLOR)
    .setFooter({ text: 'Chiisana Bot' })
    .setTimestamp();

  // Générer un fichier texte avec les infos
  const fileLines = [`Paiements - ${formatMonthLabel(year, month)}`, '='.repeat(40), ''];
  for (const stat of stats) {
    const paypal = paypalMap.get(stat._id) || 'NON RENSEIGNÉ';
    const user = await interaction.client.users.fetch(stat._id).catch(() => null);
    const userName = user ? user.username : 'Utilisateur inconnu';

    fileLines.push(`${userName} (${stat._id})`);
    fileLines.push(`PayPal: ${paypal}`);
    fileLines.push(`Montant: ${stat.totalPay.toFixed(2)}€ (${stat.chapters} chapitres)`);
    fileLines.push('');
  }
  fileLines.push('='.repeat(40));
  fileLines.push(`TOTAL: ${totalGlobal.toFixed(2)}€`);

  const buffer = Buffer.from(fileLines.join('\n'), 'utf-8');
  const filename = `paiements_${month + 1}-${year}.txt`;
  const attachment = new AttachmentBuilder(buffer, { name: filename });

  await interaction.reply({
    embeds: [embed],
    files: [attachment],
    flags: 64
  });
}
