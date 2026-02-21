import {
  SlashCommandBuilder,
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
  .setName('bilan')
  .setDescription('Voir votre bilan mensuel');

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

async function buildMonthSelect(userId, selectedYear, selectedMonth) {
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

export async function execute(interaction) {
  const targetUser = interaction.user;

  const now = new Date();
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();

  const embed = await buildUserStatusEmbed(
    targetUser.id,
    targetUser.username,
    year,
    month
  );

  const selectRow = await buildMonthSelect(targetUser.id, year, month);
  const logsButton = buildLogsButton(targetUser.id, year, month);

  await interaction.reply({
    embeds: [embed],
    components: [selectRow, logsButton],
    ephemeral: false
  });
}
