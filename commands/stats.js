import { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } from 'discord.js';
import ProgressEntry from '../models/ProgressEntry.js';
import ChannelConfig from '../models/ChannelConfig.js';
import { ROLE_EMOJIS, BOT_COLOR } from '../config/constants.js';

export const data = new SlashCommandBuilder()
  .setName('statistiques')
  .setDescription('Voir les statistiques globales du bot')
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator);

export async function execute(interaction) {
  // Statistiques globales
  const totalEntries = await ProgressEntry.countDocuments();
  
  // MODIFIÉ: compter les séries (1 config = 1 série, peu importe le nombre de channels)
  const totalSeries = await ChannelConfig.countDocuments();

  // Top contributeurs
  const topContributors = await ProgressEntry.aggregate([
    {
      $group: {
        _id: "$userId",
        totalChapters: { $sum: 1 },
        totalPay: { $sum: "$rateApplied" }
      }
    },
    { $sort: { totalChapters: -1 } },
    { $limit: 5 }
  ]);

  // Stats par rôle
  const statsByRole = await ProgressEntry.aggregate([
    {
      $group: {
        _id: "$roleName",
        count: { $sum: 1 },
        totalPay: { $sum: "$rateApplied" }
      }
    },
    { $sort: { count: -1 } }
  ]);

  // Total à payer
  const totalPayResult = await ProgressEntry.aggregate([
    {
      $group: {
        _id: null,
        total: { $sum: "$rateApplied" }
      }
    }
  ]);
  const totalPay = totalPayResult[0]?.total || 0;

  const embed = new EmbedBuilder()
    .setTitle('📊 Statistiques Globales')
    .setColor(BOT_COLOR)
    .setFooter({ text: 'Chiisana Bot' })
    .setTimestamp();

  embed.addFields({
    name: '📈 Général',
    value: [
      `📚 **${totalSeries}** série(s) configurée(s)`,
      `📝 **${totalEntries}** entrée(s) de progression`,
      `💰 **${totalPay.toFixed(2)}€** total à payer`
    ].join('\n'),
    inline: false
  });

  if (statsByRole.length > 0) {
    const roleStats = statsByRole.map(stat => {
      const emoji = ROLE_EMOJIS[stat._id] || '🔹';
      return `${emoji} ${stat._id}: ${stat.count} (${stat.totalPay.toFixed(2)}€)`;
    }).join('\n');

    embed.addFields({
      name: '🎭 Par Rôle',
      value: roleStats,
      inline: true
    });
  }

  if (topContributors.length > 0) {
    const topList = topContributors.map((user, index) => {
      const medal = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣'][index] || `${index + 1}.`;
      return `${medal} <@${user._id}>: ${user.totalChapters} chap. (${user.totalPay.toFixed(2)}€)`;
    }).join('\n');

    embed.addFields({
      name: '🏆 Top Contributeurs',
      value: topList,
      inline: true
    });
  }

  await interaction.reply({ embeds: [embed] });
}