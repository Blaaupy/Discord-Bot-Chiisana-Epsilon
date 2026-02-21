import { EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import ProgressEntry from '../models/ProgressEntry.js';
import ChannelConfig from '../models/ChannelConfig.js';
import { getMonthRange, formatMonthLabel, formatDate } from '../utils/date.js';
import { ROLE_EMOJIS, BOT_COLOR } from '../config/constants.js';
import { showChapitresPage } from '../commands/adminChapitres.js';
import { logProgressAction } from '../utils/auditLogger.js';

const PAGE_SIZE = 20;

export default async function handleSelectMenu(interaction) {
  if (!interaction.isStringSelectMenu()) return;

  const customId = interaction.customId;

  if (customId.startsWith('userstatus_month')) {
    await handleUserStatusMonth(interaction);
  }

  if (customId.startsWith('admin_userstatus_month')) {
    await handleAdminUserStatusMonth(interaction);
  }

  if (customId.startsWith('logs_month')) {
    await handleLogsMonth(interaction);
  }

  if (customId.startsWith('ads|')) {
    await handleAdminDeleteSelect(interaction);
  }
}

// ============================================
// USER STATUS - Select Menu Handler
// ============================================
async function handleUserStatusMonth(interaction) {
  const [, userId] = interaction.customId.split('|');
  const [year, month] = interaction.values[0].split('-').map(Number);

  const user = await interaction.client.users.fetch(userId);

  const embed = await buildUserStatusEmbed(userId, user.username, year, month);
  const selectRow = await buildUserStatusMonthSelect(userId, year, month);
  const logsButton = buildLogsButton(userId, year, month);

  await interaction.update({
    embeds: [embed],
    components: [selectRow, logsButton]
  });
}

async function buildUserStatusEmbed(userId, username, year, month) {
  const { start, end } = getMonthRange(year, month);

  const stats = await ProgressEntry.aggregate([
    {
      $match: {
        userId,
        timestamp: { $gte: start, $lt: end }
      }
    },
    {
      $group: {
        _id: "$roleName",
        chapters: { $sum: 1 },
        totalPay: { $sum: "$rateApplied" }
      }
    }
  ]);

  const embed = new EmbedBuilder()
    .setTitle(`📊 Bilan de ${username}`)
    .setDescription(`**${formatMonthLabel(year, month)}**`)
    .setColor(BOT_COLOR)
    .setFooter({ text: 'Chiisana Bot' })
    .setTimestamp();

  if (!stats.length) {
    embed.addFields({
      name: '📭 Aucun travail',
      value: 'Aucun travail enregistré pour ce mois.'
    });
    return embed;
  }

  let description = '';
  let totalGlobal = 0;

  for (const stat of stats) {
    description += `**${stat._id}** → ${stat.chapters} chap. (**${stat.totalPay.toFixed(2)}€**)\n`;
    totalGlobal += stat.totalPay;
  }

  description += `\n💰 **Total : ${totalGlobal.toFixed(2)}€**`;
  embed.setDescription(`**${formatMonthLabel(year, month)}**\n\n${description}`);

  return embed;
}

async function buildUserStatusMonthSelect(userId, selectedYear, selectedMonth) {
  const dates = await ProgressEntry.find({ userId })
    .select('timestamp')
    .sort({ timestamp: -1 });

  const uniqueMonths = new Set();
  for (const entry of dates) {
    const d = new Date(entry.timestamp);
    uniqueMonths.add(`${d.getUTCFullYear()}-${d.getUTCMonth()}`);
  }

  const options = [...uniqueMonths].map(key => {
    const [year, month] = key.split('-').map(Number);
    return {
      label: formatMonthLabel(year, month),
      value: key,
      default: year === selectedYear && month === selectedMonth
    };
  });

  return new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId(`userstatus_month|${userId}`)
      .setPlaceholder('📅 Choisir un mois')
      .addOptions(options)
  );
}

function buildLogsButton(userId, year, month) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`user_logs|${userId}|${year}|${month}|0`)
      .setLabel('📋 Voir les chapitres')
      .setStyle(ButtonStyle.Primary)
  );
}

// ============================================
// LOGS - Select Menu Handler
// ============================================
async function handleLogsMonth(interaction) {
  const [, channelId, role] = interaction.customId.split('|');
  const [year, monthNum] = interaction.values[0].split('-').map(Number);

  // MODIFIÉ: recherche dans le tableau channels
  const config = await ChannelConfig.findOne({ 'channels.channelId': channelId });
  if (!config) {
    return interaction.update({
      content: '❌ Série inconnue.',
      components: [],
      embeds: []
    });
  }

  const start = new Date(Date.UTC(year, monthNum - 1, 1));
  const end = new Date(Date.UTC(year, monthNum, 1));

  const query = {
    seriesSlug: config.slug,
    roleName: role,
    timestamp: { $gte: start, $lt: end }
  };

  const totalCount = await ProgressEntry.countDocuments(query);
  if (!totalCount) {
    return interaction.update({
      content: `❌ Aucun log pour ${role} (${year}-${monthNum.toString().padStart(2, '0')}).`,
      components: [],
      embeds: []
    });
  }

  const logs = await ProgressEntry.find(query)
    .sort({ chapterNumber: 1 })
    .limit(PAGE_SIZE);

  const lines = logs.map(e =>
    `Chap ${e.chapterNumber} — ${role} — <@${e.userId}> — ${formatDate(e.timestamp)}`
  );

  const maxPage = Math.floor((totalCount - 1) / PAGE_SIZE);
  const month = `${year}-${monthNum.toString().padStart(2, '0')}`;

  const pageRow = new ActionRowBuilder();
  if (maxPage > 0) {
    pageRow.addComponents(
      new ButtonBuilder()
        .setCustomId(`show_logs|${channelId}|${role}|1|${month}`)
        .setLabel('➡️ Suivant')
        .setStyle(ButtonStyle.Secondary)
    );
  }

  const monthSelectRow = await buildLogsMonthSelect(channelId, role, month);

  const resetRow = new ActionRowBuilder();
  resetRow.addComponents(
    new ButtonBuilder()
      .setCustomId(`show_logs|${channelId}|${role}|0`)
      .setLabel('📖 Voir tous les logs')
      .setStyle(ButtonStyle.Success)
  );

  const embed = new EmbedBuilder()
    .setTitle(`📚 ${config.name} — ${role}`)
    .setDescription(`(${month})\n\n${lines.join('\n')}`)
    .setColor(BOT_COLOR)
    .setFooter({ text: `Page 1/${maxPage + 1} • Chiisana Bot` })
    .setTimestamp();

  const rows = [];
  if (pageRow.components.length) rows.push(pageRow);
  rows.push(monthSelectRow);
  rows.push(resetRow);

  await interaction.update({ embeds: [embed], components: rows });
}

async function buildLogsMonthSelect(channelId, role, selectedMonth) {
  // MODIFIÉ: recherche dans le tableau channels
  const config = await ChannelConfig.findOne({ 'channels.channelId': channelId });
  
  const query = { 
    seriesSlug: config.slug,
    roleName: role 
  };
  
  const entries = await ProgressEntry.find(query)
    .select('timestamp')
    .sort({ timestamp: -1 });

  const uniqueMonths = new Set();
  for (const entry of entries) {
    const d = new Date(entry.timestamp);
    uniqueMonths.add(`${d.getUTCFullYear()}-${(d.getUTCMonth() + 1).toString().padStart(2, '0')}`);
  }

  const monthNames = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
    'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];

  const options = [...uniqueMonths].map(key => {
    const [year, monthNum] = key.split('-').map(Number);
    return {
      label: `${monthNames[monthNum - 1]} ${year}`,
      value: key,
      default: key === selectedMonth
    };
  });

  return new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId(`logs_month|${channelId}|${role}`)
      .setPlaceholder('📅 Filtrer par mois')
      .addOptions(options.slice(0, 25))
  );
}

// ============================================
// ADMIN USER STATUS - Select Menu Handler
// ============================================
async function handleAdminUserStatusMonth(interaction) {
  const [, userId] = interaction.customId.split('|');
  const [year, month] = interaction.values[0].split('-').map(Number);

  const user = await interaction.client.users.fetch(userId);

  const embed = await buildUserStatusEmbed(userId, user.username, year, month);
  const selectRow = await buildUserStatusMonthSelectAdmin(userId, year, month);

  const totalCount = await ProgressEntry.countDocuments({ userId });

  const components = [];
  if (selectRow) {
    components.push(selectRow);
  }

  if (totalCount > 0) {
    const logsButton = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`acp|${userId}|a|0`)
        .setLabel(`📋 Voir les chapitres (${totalCount})`)
        .setStyle(ButtonStyle.Primary)
    );
    components.push(logsButton);
  }

  await interaction.update({
    embeds: [embed],
    components
  });
}

async function buildUserStatusMonthSelectAdmin(userId, selectedYear, selectedMonth) {
  const dates = await ProgressEntry.find({ userId })
    .select('timestamp')
    .sort({ timestamp: -1 });

  const uniqueMonths = new Set();
  for (const entry of dates) {
    const d = new Date(entry.timestamp);
    uniqueMonths.add(`${d.getUTCFullYear()}-${d.getUTCMonth()}`);
  }

  if (!uniqueMonths.size) return null;

  const options = [...uniqueMonths].map(key => {
    const [year, month] = key.split('-').map(Number);
    return {
      label: formatMonthLabel(year, month),
      value: key,
      default: year === selectedYear && month === selectedMonth
    };
  });

  return new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId(`admin_userstatus_month|${userId}`)
      .setPlaceholder('📅 Choisir un mois')
      .addOptions(options)
  );
}

// ============================================
// ADMIN DELETE SELECT - Handler
// ============================================
async function handleAdminDeleteSelect(interaction) {
  const [, userId, channelIdShort, pageStr] = interaction.customId.split('|');
  const entryId = interaction.values[0];

  const entry = await ProgressEntry.findById(entryId);

  if (!entry) {
    return interaction.update({
      content: '❌ Entrée non trouvée.',
      embeds: [],
      components: []
    });
  }

  // MODIFIÉ: recherche par slug
  const config = await ChannelConfig.findOne({ slug: entry.seriesSlug });
  const serieName = config ? config.name : 'Inconnu';
  const emoji = ROLE_EMOJIS[entry.roleName] || '🔹';

  const embed = new EmbedBuilder()
    .setTitle('⚠️ Confirmer la suppression (Admin)')
    .setDescription(`${emoji} **${serieName}**\n📄 Chapitre **${entry.chapterNumber}** • ${entry.roleName}\n💰 **${(entry.rateApplied || 0).toFixed(2)}€**\n\nVoulez-vous vraiment supprimer cette entrée ?`)
    .setColor(BOT_COLOR)
    .setFooter({ text: 'Chiisana Bot' })
    .setTimestamp();

  const row = new ActionRowBuilder()
    .addComponents(
      new ButtonBuilder()
        .setCustomId(`ady|${entryId}|${userId}|${channelIdShort}|${pageStr}`)
        .setLabel('✅ Oui, supprimer')
        .setStyle(ButtonStyle.Danger),
      new ButtonBuilder()
        .setCustomId(`adn|${userId}|${channelIdShort}|${pageStr}`)
        .setLabel('❌ Annuler')
        .setStyle(ButtonStyle.Secondary)
    );

  await interaction.update({
    embeds: [embed],
    components: [row]
  });
}