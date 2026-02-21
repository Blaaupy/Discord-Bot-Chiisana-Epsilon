import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, StringSelectMenuBuilder } from 'discord.js';
import ChannelConfig from '../models/ChannelConfig.js';
import ProgressEntry from '../models/ProgressEntry.js';
import { formatDate, getMonthRange, formatMonthLabel } from '../utils/date.js';
import { ROLE_EMOJIS, BOT_COLOR } from '../config/constants.js';
import { logProgressAction } from '../utils/auditLogger.js';
import { showChapitresPage } from '../commands/adminChapitres.js';

const PAGE_SIZE = 15;

export default async function handleLogButton(interaction) {
  if (!interaction.isButton()) return;

  const customId = interaction.customId;

  if (customId.startsWith('delete_confirm')) {
    await handleDeleteConfirm(interaction);
  }

  if (customId.startsWith('delete_yes')) {
    await handleDeleteYes(interaction);
  }

  if (customId.startsWith('delete_no')) {
    await handleDeleteNo(interaction);
  }

  if (customId.startsWith('show_logs')) {
    await handleShowLogs(interaction);
  }

  if (customId.startsWith('user_logs')) {
    await handleUserLogs(interaction);
  }

  if (customId.startsWith('acp|')) {
    await handleAdminChapitresPage(interaction);
  }

  if (customId.startsWith('ady|')) {
    await handleAdminDeleteYes(interaction);
  }

  if (customId.startsWith('adn|')) {
    await handleAdminDeleteCancel(interaction);
  }
}

async function handleDeleteConfirm(interaction) {
  const [, entryId, serieName, chapterNumber, roleName] = interaction.customId.split('|');
  const emoji = ROLE_EMOJIS[roleName] || '🔹';

  const embed = new EmbedBuilder()
    .setTitle('⚠️ Confirmer la suppression')
    .setDescription(`${emoji} **${serieName}**\n📄 Chapitre **${chapterNumber}** • ${roleName}\n\nVoulez-vous vraiment supprimer cette entrée ?`)
    .setColor(BOT_COLOR)
    .setFooter({ text: 'Chiisana Bot' })
    .setTimestamp();

  const row = new ActionRowBuilder()
    .addComponents(
      new ButtonBuilder()
        .setCustomId(`delete_yes|${entryId}|${serieName}|${chapterNumber}|${roleName}`)
        .setLabel('✅ Oui, supprimer')
        .setStyle(ButtonStyle.Danger),
      new ButtonBuilder()
        .setCustomId(`delete_no`)
        .setLabel('❌ Annuler')
        .setStyle(ButtonStyle.Secondary)
    );

  await interaction.update({
    embeds: [embed],
    components: [row]
  });
}

async function handleDeleteYes(interaction) {
  const [, entryId, serieName, chapterNumber, roleName] = interaction.customId.split('|');

  const entry = await ProgressEntry.findById(entryId);
  if (!entry) {
    return interaction.update({
      content: '❌ Entrée non trouvée.',
      embeds: [],
      components: []
    });
  }

  await logProgressAction('delete', interaction, {
    channelId: entry.channelId,
    chapterNumber: entry.chapterNumber,
    roleName: entry.roleName,
    entryId: entry._id
  });

  await ProgressEntry.deleteOne({ _id: entryId });

  const emoji = ROLE_EMOJIS[roleName] || '🔹';

  const embed = new EmbedBuilder()
    .setTitle('🗑️ Entrée supprimée')
    .setDescription(`${emoji} **${serieName}**\n📄 Chapitre **${chapterNumber}** • ${roleName}`)
    .setColor(BOT_COLOR)
    .setFooter({ text: 'Chiisana Bot' })
    .setTimestamp();

  await interaction.update({
    embeds: [embed],
    components: []
  });
}

async function handleDeleteNo(interaction) {
  const embed = new EmbedBuilder()
    .setTitle('❌ Suppression annulée')
    .setDescription('L\'entrée n\'a pas été supprimée.')
    .setColor(BOT_COLOR)
    .setFooter({ text: 'Chiisana Bot' })
    .setTimestamp();

  await interaction.update({
    embeds: [embed],
    components: []
  });
}

async function handleShowLogs(interaction) {
  const [, channelId, role, pageStr, monthFilter] = interaction.customId.split('|');
  const page = parseInt(pageStr || '0');
  const month = monthFilter || null;

  // MODIFIÉ: recherche dans le tableau channels
  const config = await ChannelConfig.findOne({ 'channels.channelId': channelId });
  if (!config) return interaction.reply({ content: '❌ Série inconnue.', flags: 64 });

  const query = {
    seriesSlug: config.slug,
    roleName: role
  };

  if (month) {
    const [year, monthNum] = month.split('-').map(Number);
    const start = new Date(Date.UTC(year, monthNum - 1, 1));
    const end = new Date(Date.UTC(year, monthNum, 1));
    query.timestamp = { $gte: start, $lt: end };
  }

  const totalCount = await ProgressEntry.countDocuments(query);
  if (!totalCount) {
    return interaction.update({
      content: `❌ Aucun log pour ${role}${month ? ' (' + month + ')' : ''}.`,
      components: [],
      embeds: []
    });
  }

  const logs = await ProgressEntry.find(query)
    .sort({ chapterNumber: 1 })
    .skip(page * PAGE_SIZE)
    .limit(PAGE_SIZE);

  const lines = logs.map(e =>
    `Chap ${e.chapterNumber} — ${role} — <@${e.userId}> — ${formatDate(e.timestamp)}`
  );

  const maxPage = Math.floor((totalCount - 1) / PAGE_SIZE);

  const pageRow = new ActionRowBuilder();
  if (page > 0) pageRow.addComponents(
    new ButtonBuilder()
      .setCustomId(`show_logs|${channelId}|${role}|${page - 1}${month ? `|${month}` : ''}`)
      .setLabel('⬅️ Précédent')
      .setStyle(ButtonStyle.Secondary)
  );
  if (page < maxPage) pageRow.addComponents(
    new ButtonBuilder()
      .setCustomId(`show_logs|${channelId}|${role}|${page + 1}${month ? `|${month}` : ''}`)
      .setLabel('➡️ Suivant')
      .setStyle(ButtonStyle.Secondary)
  );

  const monthSelectRow = await buildMonthSelectLogs(channelId, role, month);

  const resetRow = new ActionRowBuilder();
  if (month) {
    resetRow.addComponents(
      new ButtonBuilder()
        .setCustomId(`show_logs|${channelId}|${role}|0`)
        .setLabel('📖 Voir tous les logs')
        .setStyle(ButtonStyle.Success)
    );
  }

  const embed = new EmbedBuilder()
    .setTitle(`📚 ${config.name} — ${role}`)
    .setDescription(`${month ? `(${month})\n\n` : ''}${lines.join('\n')}`)
    .setColor(BOT_COLOR)
    .setFooter({ text: `Page ${page + 1}/${maxPage + 1} • Chiisana Bot` })
    .setTimestamp();

  const rows = [];
  if (pageRow.components.length) rows.push(pageRow);
  rows.push(monthSelectRow);
  if (resetRow.components.length) rows.push(resetRow);

  await interaction.update({ embeds: [embed], components: rows });
}

async function handleUserLogs(interaction) {
  const [, userId, yearStr, monthStr, pageStr] = interaction.customId.split('|');
  const year = parseInt(yearStr);
  const month = parseInt(monthStr);
  const page = parseInt(pageStr || '0');

  const { start, end } = getMonthRange(year, month);

  const query = {
    userId,
    timestamp: { $gte: start, $lt: end }
  };

  const totalCount = await ProgressEntry.countDocuments(query);
  if (!totalCount) {
    return interaction.update({
      content: '❌ Aucun chapitre enregistré pour ce mois.',
      components: [],
      embeds: []
    });
  }

  const logs = await ProgressEntry.find(query)
    .sort({ timestamp: -1 })
    .skip(page * PAGE_SIZE)
    .limit(PAGE_SIZE);

  const user = await interaction.client.users.fetch(userId);
  const maxPage = Math.floor((totalCount - 1) / PAGE_SIZE);

  // Récupérer les configs pour les slugs
  const slugs = [...new Set(logs.map(e => e.seriesSlug))];
  const configs = await ChannelConfig.find({ slug: { $in: slugs } });
  const configMap = new Map(configs.map(c => [c.slug, c]));

  const lines = [];
  for (const entry of logs) {
    const config = configMap.get(entry.seriesSlug);
    const serieName = config ? config.name : 'Inconnu';
    const emoji = ROLE_EMOJIS[entry.roleName] || '🔹';
    lines.push(`${emoji} **${serieName}** • Ch.${entry.chapterNumber} • ${entry.roleName} (**${(entry.rateApplied || 0).toFixed(2)}€**)`);
  }

  const embed = new EmbedBuilder()
    .setTitle(`📋 Chapitres de ${user.username}`)
    .setDescription(lines.join('\n'))
    .setColor(BOT_COLOR)
    .setFooter({ text: `Page ${page + 1}/${maxPage + 1} • ${totalCount} chapitre(s) • Chiisana Bot` })
    .setTimestamp();

  const pageRow = new ActionRowBuilder();
  if (page > 0) pageRow.addComponents(
    new ButtonBuilder()
      .setCustomId(`user_logs|${userId}|${year}|${month}|${page - 1}`)
      .setLabel('⬅️ Précédent')
      .setStyle(ButtonStyle.Secondary)
  );
  if (page < maxPage) pageRow.addComponents(
    new ButtonBuilder()
      .setCustomId(`user_logs|${userId}|${year}|${month}|${page + 1}`)
      .setLabel('➡️ Suivant')
      .setStyle(ButtonStyle.Secondary)
  );

  const backRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`user_back|${userId}|${year}|${month}`)
      .setLabel('📊 Retour au bilan')
      .setStyle(ButtonStyle.Primary)
  );

  const rows = [];
  if (pageRow.components.length) rows.push(pageRow);
  rows.push(backRow);

  await interaction.update({ embeds: [embed], components: rows });
}

async function buildMonthSelectLogs(channelId, role, selectedMonth) {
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

// Admin handlers
async function handleAdminChapitresPage(interaction) {
  const [, userId, channelIdShort, pageStr] = interaction.customId.split('|');
  const page = parseInt(pageStr);
  const user = await interaction.client.users.fetch(userId);
  const channelId = channelIdShort === 'a' ? 'all' : channelIdShort;
  await showChapitresPage(interaction, user, channelId, page);
}

async function handleAdminDeleteYes(interaction) {
  const [, entryId, userId, channelIdShort, pageStr] = interaction.customId.split('|');

  const entry = await ProgressEntry.findById(entryId);

  if (!entry) {
    return interaction.update({
      content: '❌ Entrée non trouvée.',
      embeds: [],
      components: []
    });
  }

  // MODIFIÉ: recherche par slug au lieu de channelId
  const config = await ChannelConfig.findOne({ slug: entry.seriesSlug });
  const serieName = config ? config.name : 'Inconnu';
  const emoji = ROLE_EMOJIS[entry.roleName] || '🔹';

  await logProgressAction('admin_delete', interaction, {
    channelId: entry.channelId,
    chapterNumber: entry.chapterNumber,
    roleName: entry.roleName,
    entryId: entry._id,
    targetUserId: userId
  });

  await ProgressEntry.deleteOne({ _id: entry._id });

  const embed = new EmbedBuilder()
    .setTitle('🗑️ Entrée supprimée')
    .setDescription(`${emoji} **${serieName}**\n📄 Chapitre **${entry.chapterNumber}** • ${entry.roleName}\n\nSupprimé par <@${interaction.user.id}>`)
    .setColor(BOT_COLOR)
    .setFooter({ text: 'Chiisana Bot' })
    .setTimestamp();

  await interaction.update({
    embeds: [embed],
    components: []
  });

  const user = await interaction.client.users.fetch(userId);
  const channelId = channelIdShort === 'a' ? 'all' : channelIdShort;

  await showChapitresPage(interaction, user, channelId, parseInt(pageStr));
}

async function handleAdminDeleteCancel(interaction) {
  const [, userId, channelIdShort, pageStr] = interaction.customId.split('|');
  const user = await interaction.client.users.fetch(userId);
  const channelId = channelIdShort === 'a' ? 'all' : channelIdShort;
  await showChapitresPage(interaction, user, channelId, parseInt(pageStr));
}