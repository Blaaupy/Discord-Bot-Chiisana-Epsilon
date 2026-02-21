import { SlashCommandBuilder, EmbedBuilder } from 'discord.js';
import ProgressEntry from '../models/ProgressEntry.js';
import { ROLE_EMOJIS, BOT_COLOR } from '../config/constants.js';

export const data = new SlashCommandBuilder()
  .setName('classement')
  .setDescription('Voir le classement des contributeurs')

  .addStringOption(option =>
    option.setName('periode')
      .setDescription('Période du classement')
      .setRequired(false)
      .addChoices(
        { name: 'Tout le temps', value: 'all' },
        { name: 'Ce mois', value: 'month' },
        { name: 'Cette année', value: 'year' },
      )
  );

export async function execute(interaction) {
  const period = interaction.options.getString('periode') || 'all';

  // Construire le filtre de date
  const now = new Date();
  let dateFilter = {};

  if (period === 'month') {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    dateFilter = { timestamp: { $gte: start } };
  } else if (period === 'year') {
    const start = new Date(now.getFullYear(), 0, 1);
    dateFilter = { timestamp: { $gte: start } };
  }

  // Récupérer le classement
  const leaderboard = await ProgressEntry.aggregate([
    { $match: dateFilter },
    {
      $group: {
        _id: "$userId",
        totalChapters: { $sum: 1 },
        totalPay: { $sum: "$rateApplied" }
      }
    },
    { $sort: { totalChapters: -1 } },
    { $limit: 10 }
  ]);

  if (!leaderboard.length) {
    return interaction.reply('📭 Aucun contributeur trouvé pour cette période.');
  }

  const periodLabel = {
    'all': 'tout temps',
    'month': 'ce mois',
    'year': 'cette année'
  }[period];

  const embed = new EmbedBuilder()
    .setTitle(`🏆 Classement (${periodLabel})`)
    .setColor(BOT_COLOR)
    .setFooter({ text: 'Chiisana Bot' })
    .setTimestamp();

  // Top 3 avec médailles
  const medals = ['🥇', '🥈', '🥉'];

  const leaderboardText = leaderboard.map((user, index) => {
    const medal = medals[index] || `${index + 1}.`;
    return `${medal} <@${user._id}>\n📖 **${user.totalChapters}** chapitres • 💰 **${user.totalPay.toFixed(2)}€**`;
  }).join('\n\n');

  embed.setDescription(leaderboardText);

  // Stats par rôle pour le top 1
  if (leaderboard.length > 0) {
    const topUserId = leaderboard[0]._id;
    const roleStats = await ProgressEntry.aggregate([
      { $match: { userId: topUserId, ...dateFilter } },
      {
        $group: {
          _id: "$roleName",
          count: { $sum: 1 }
        }
      },
      { $sort: { count: -1 } }
    ]);

    if (roleStats.length > 0) {
      const topRoles = roleStats.slice(0, 3).map(r => {
        const emoji = ROLE_EMOJIS[r._id] || '🔹';
        return `${emoji} ${r._id}: ${r.count}`;
      }).join(' • ');

      embed.addFields({
        name: '📊 Rôles du champion',
        value: topRoles,
        inline: false
      });
    }
  }

  await interaction.reply({ embeds: [embed] });
}
