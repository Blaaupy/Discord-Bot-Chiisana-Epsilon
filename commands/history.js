import { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } from 'discord.js';
import AuditLog from '../models/AuditLog.js';
import ChannelConfig from '../models/ChannelConfig.js';
import ProgressEntry from '../models/ProgressEntry.js';
import { formatDate } from '../utils/date.js';
import { ROLE_EMOJIS, BOT_COLOR } from '../config/constants.js';

export const data = new SlashCommandBuilder()
  .setName('historique')
  .setDescription('Voir l\'historique des actions sur un chapitre')
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)

  .addChannelOption(option =>
    option.setName('salon')
      .setDescription('Le salon de la série')
      .setRequired(true)
  )

  .addNumberOption(option =>
    option.setName('chapitre')
      .setDescription('Numéro du chapitre')
      .setRequired(true)
  );

export async function execute(interaction) {
  const channel = interaction.options.getChannel('salon');
  const chapterNumber = interaction.options.getNumber('chapitre');

  // MODIFIÉ: recherche dans le tableau channels
  const config = await ChannelConfig.findOne({ 'channels.channelId': channel.id });
  if (!config) {
    return interaction.reply('❌ Ce salon n\'est pas configuré.');
  }

  // Récupérer les entrées de progression pour ce chapitre (via slug global)
  const entries = await ProgressEntry.find({
    seriesSlug: config.slug,
    chapterNumber
  }).sort({ timestamp: 1 });

  // Récupérer les logs d'audit
  const auditLogs = await AuditLog.find({
    channelId: channel.id,
    'details.chapterNumber': chapterNumber
  }).sort({ timestamp: 1 });

  const embed = new EmbedBuilder()
    .setTitle(`📜 Historique - Chapitre ${chapterNumber}`)
    .setDescription(`📚 **${config.name}**`)
    .setColor(BOT_COLOR)
    .setFooter({ text: 'Chiisana Bot' })
    .setTimestamp();

  if (!entries.length && !auditLogs.length) {
    embed.addFields({
      name: '📭 Aucun historique',
      value: 'Aucune action enregistrée pour ce chapitre.'
    });
    return interaction.reply({ embeds: [embed] });
  }

  // État actuel
  if (entries.length > 0) {
    const currentStatus = entries.map(e => {
      const emoji = ROLE_EMOJIS[e.roleName] || '🔹';
      return `${emoji} ${e.roleName}: <@${e.userId}> (${formatDate(e.timestamp)})`;
    }).join('\n');

    embed.addFields({
      name: '📋 État actuel',
      value: currentStatus,
      inline: false
    });
  }

  // Historique des actions
  if (auditLogs.length > 0) {
    const historyLines = auditLogs.slice(0, 15).map(log => {
      const actionEmoji = {
        'update': '➕',
        'delete': '➖',
        'admin_delete': '🔧',
        'assign': '👤'
      }[log.action] || '📝';

      const role = log.details?.roleName || '?';
      return `${actionEmoji} ${log.action} - ${role} par <@${log.userId}> (${formatDate(log.timestamp)})`;
    }).join('\n');

    embed.addFields({
      name: '📜 Historique des actions',
      value: historyLines,
      inline: false
    });

    if (auditLogs.length > 15) {
      embed.addFields({
        name: '...',
        value: `*...et ${auditLogs.length - 15} autre(s) action(s)*`,
        inline: false
      });
    }
  }

  await interaction.reply({ embeds: [embed] });
}