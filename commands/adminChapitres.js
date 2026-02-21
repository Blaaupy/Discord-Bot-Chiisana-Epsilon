import { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder } from 'discord.js';
import ProgressEntry from '../models/ProgressEntry.js';
import ChannelConfig from '../models/ChannelConfig.js';
import { ROLE_EMOJIS, BOT_COLOR } from '../config/constants.js';

const ENTRIES_PER_PAGE = 10;

export const data = new SlashCommandBuilder()
  .setName('admin_chapitres')
  .setDescription('Voir les chapitres d\'un utilisateur avec suppression (Admin)')
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
  .addUserOption(option =>
    option.setName('utilisateur')
      .setDescription('L\'utilisateur à consulter')
      .setRequired(true)
  )
  .addChannelOption(option =>
    option.setName('salon')
      .setDescription('Filtrer par série (optionnel)')
      .setRequired(false)
  );

export async function execute(interaction) {
  const targetUser = interaction.options.getUser('utilisateur');
  const targetChannel = interaction.options.getChannel('salon');
  await showChapitresPage(interaction, targetUser, targetChannel?.id || 'all', 0);
}

export async function showChapitresPage(interaction, targetUser, channelId, page) {
  const query = { userId: targetUser.id };
  
  if (channelId !== 'all') {
    // MODIFIÉ: récupérer le slug depuis le channel
    const config = await ChannelConfig.findOne({ 'channels.channelId': channelId });
    if (config) {
      query.seriesSlug = config.slug;
    }
  }

  const totalCount = await ProgressEntry.countDocuments(query);

  if (!totalCount) {
    if (interaction.replied || interaction.deferred) {
      return interaction.editReply({
        content: `📭 **${targetUser.username}** n'a aucun chapitre enregistré.`,
        embeds: [],
        components: []
      });
    }
    return interaction.reply({ content: `📭 **${targetUser.username}** n'a aucun chapitre enregistré.`, flags: 64 });
  }

  const entries = await ProgressEntry.find(query)
    .sort({ timestamp: -1 })
    .skip(page * ENTRIES_PER_PAGE)
    .limit(ENTRIES_PER_PAGE);

  const maxPage = Math.floor((totalCount - 1) / ENTRIES_PER_PAGE);
  const startNum = page * ENTRIES_PER_PAGE + 1;
  const endNum = Math.min((page + 1) * ENTRIES_PER_PAGE, totalCount);

  // Récupérer les configs pour tous les slugs
  const slugs = [...new Set(entries.map(e => e.seriesSlug))];
  const configs = await ChannelConfig.find({ slug: { $in: slugs } });
  const configMap = new Map(configs.map(c => [c.slug, c]));

  const lines = [];
  const selectOptions = [];

  for (const entry of entries) {
    const config = configMap.get(entry.seriesSlug);
    const serieName = config ? config.name : 'Inconnu';
    const emoji = ROLE_EMOJIS[entry.roleName] || '🔹';
    const fullId = entry._id.toString();

    lines.push(`${emoji} **${serieName}** • Ch.${entry.chapterNumber} — ${entry.roleName} (**${(entry.rateApplied || 0).toFixed(2)}€**)`);

    selectOptions.push({
      label: `${serieName.slice(0, 20)} Ch.${entry.chapterNumber}`,
      description: `${entry.roleName} - ${(entry.rateApplied || 0).toFixed(2)}€`,
      value: fullId,
      emoji: emoji
    });
  }

  let paginationHint = '';
  if (maxPage > 0) {
    paginationHint = `\n\n📄 **Affichage ${startNum}-${endNum} sur ${totalCount} chapitres**\n*Utilisez les boutons ci-dessous pour naviguer*`;
  } else {
    paginationHint = `\n\n📄 **${totalCount} chapitre(s)**`;
  }

  const embed = new EmbedBuilder()
    .setTitle(`📋 Chapitres de ${targetUser.username}`)
    .setDescription(`${lines.join('\n')}${paginationHint}\n\n🗑️ *Menu déroulant ↓ pour supprimer*`)
    .setColor(BOT_COLOR)
    .setThumbnail(targetUser.displayAvatarURL())
    .setFooter({ text: `Page ${page + 1}/${maxPage + 1} • Chiisana Bot` })
    .setTimestamp();

  const selectRow = new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId(`ads|${targetUser.id}|${channelId === 'all' ? 'a' : channelId.slice(-6)}|${page}`)
      .setPlaceholder('🗑️ Sélectionner une entrée à supprimer')
      .addOptions(selectOptions)
  );

  const pageRow = new ActionRowBuilder();
  if (page > 0) {
    pageRow.addComponents(
      new ButtonBuilder()
        .setCustomId(`acp|${targetUser.id}|${channelId === 'all' ? 'a' : channelId.slice(-6)}|${page - 1}`)
        .setLabel('⬅️ Précédent')
        .setStyle(ButtonStyle.Secondary)
    );
  }
  if (page < maxPage) {
    pageRow.addComponents(
      new ButtonBuilder()
        .setCustomId(`acp|${targetUser.id}|${channelId === 'all' ? 'a' : channelId.slice(-6)}|${page + 1}`)
        .setLabel('➡️ Suivant')
        .setStyle(ButtonStyle.Secondary)
    );
  }

  const rows = [selectRow];
  if (pageRow.components.length > 0) {
    rows.push(pageRow);
  }

  if (interaction.replied || interaction.deferred) {
    await interaction.editReply({
      embeds: [embed],
      components: rows
    });
  } else {
    await interaction.reply({
      embeds: [embed],
      components: rows,
      flags: 64
    });
  }
}