import { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import ProgressEntry from '../models/ProgressEntry.js';
import ChannelConfig from '../models/ChannelConfig.js';
import { formatDate } from '../utils/date.js';
import { ROLE_EMOJIS, BOT_COLOR } from '../config/constants.js';

export const data = new SlashCommandBuilder()
  .setName('supprimer')
  .setDescription('Supprimer une de vos entrées');

export async function execute(interaction) {
  const userId = interaction.user.id;

  const recentEntries = await ProgressEntry.find({ userId })
    .sort({ timestamp: -1 })
    .limit(10);

  if (!recentEntries.length) {
    return interaction.reply('📭 Vous n\'avez aucune entrée enregistrée.');
  }

  // Récupérer les configs pour tous les slugs concernés
  const slugs = [...new Set(recentEntries.map(e => e.seriesSlug))];
  const configs = await ChannelConfig.find({ slug: { $in: slugs } });
  const configMap = new Map(configs.map(c => [c.slug, c]));

  const rows = [];
  let currentRow = new ActionRowBuilder();
  let details = `**Vos derniers projets**\n\n`;

  for (let i = 0; i < recentEntries.length; i++) {
    const entry = recentEntries[i];
    const config = configMap.get(entry.seriesSlug);
    const serieName = config ? config.name : 'Inconnu';
    const emoji = ROLE_EMOJIS[entry.roleName] || '🔹';
    const date = formatDate(entry.timestamp);

    details += `${emoji} **${serieName}** • Ch.${entry.chapterNumber} (${entry.roleName})\n└ ${date}\n`;

    const button = new ButtonBuilder()
      .setCustomId(`delete_confirm|${entry._id}|${serieName}|${entry.chapterNumber}|${entry.roleName}`)
      .setLabel(`${serieName.slice(0, 15)} - Ch.${entry.chapterNumber}`)
      .setStyle(ButtonStyle.Danger)
      .setEmoji('🗑️');

    currentRow.addComponents(button);

    if ((i + 1) % 5 === 0 || i === recentEntries.length - 1) {
      if (currentRow.components.length > 0) {
        rows.push(currentRow);
      }
      currentRow = new ActionRowBuilder();
    }
  }

  const embed = new EmbedBuilder()
    .setTitle('🗑️ Supprimer une entrée')
    .setDescription(`${details}\n🗑️ Cliquez sur un bouton pour supprimer.`)
    .setColor(BOT_COLOR)
    .setFooter({ text: 'Chiisana Bot' })
    .setTimestamp();

  await interaction.reply({
    embeds: [embed],
    components: rows,
    flags: 64
  });
}