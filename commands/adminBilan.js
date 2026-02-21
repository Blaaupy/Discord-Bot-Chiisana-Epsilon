import {
  SlashCommandBuilder,
  PermissionFlagsBits,
  EmbedBuilder,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  ButtonBuilder,
  ButtonStyle
} from 'discord.js';
import ProgressEntry from '../models/ProgressEntry.js';
import { getMonthRange, formatMonthLabel } from '../utils/date.js';
import { BOT_COLOR } from '../config/constants.js';

export const data = new SlashCommandBuilder()
  .setName('admin_bilan')
  .setDescription('Voir le bilan mensuel d\'un utilisateur (Admin)')
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
  .addUserOption(option =>
    option.setName('utilisateur')
      .setDescription('L\'utilisateur à consulter')
      .setRequired(true)
  );

/**
 * Construit l'embed de bilan pour un utilisateur
 */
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

  embed.setDescription(`**${formatMonthLabel(year, month)}**\n\n${description}\n💰 **Total : ${totalGlobal.toFixed(2)}€**`);
  return embed;
}

/**
 * Construit le select menu pour choisir un mois
 */
async function buildMonthSelect(userId, selectedYear, selectedMonth) {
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

export async function execute(interaction) {
  const targetUser = interaction.options.getUser('utilisateur');

  const now = new Date();
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();

  const embed = await buildUserStatusEmbed(
    targetUser.id,
    targetUser.username,
    year,
    month
  );

  // Compter le total de chapitres
  const totalCount = await ProgressEntry.countDocuments({ userId: targetUser.id });

  const components = [];

  // Select menu pour les mois
  const selectRow = await buildMonthSelect(targetUser.id, year, month);
  if (selectRow) {
    components.push(selectRow);
  }

  // Bouton pour voir les chapitres avec suppression
  if (totalCount > 0) {
    const logsButton = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`acp|${targetUser.id}|a|0`)
        .setLabel(`📋 Voir les chapitres (${totalCount})`)
        .setStyle(ButtonStyle.Primary)
    );
    components.push(logsButton);
  }

  await interaction.reply({
    embeds: [embed],
    components,
    flags: 64
  });
}

// Export des fonctions pour réutilisation
export { buildUserStatusEmbed, buildMonthSelect };