import { SlashCommandBuilder, EmbedBuilder } from 'discord.js';
import ProgressEntry from '../models/ProgressEntry.js';
import ChannelConfig from '../models/ChannelConfig.js';
import { ROLE_EMOJIS, BOT_COLOR } from '../config/constants.js';

export const data = new SlashCommandBuilder()
  .setName('mes_chapitres')
  .setDescription('Voir vos chapitres enregistrés')
  .addChannelOption(option =>
    option.setName('salon')
      .setDescription('Filtrer par série (optionnel)')
      .setRequired(false)
  );

export async function execute(interaction) {
  const targetUser = interaction.user;
  const targetChannel = interaction.options.getChannel('salon');

  const query = { userId: targetUser.id };
  
  if (targetChannel) {
    // MODIFIÉ: récupérer le slug depuis le channel
    const config = await ChannelConfig.findOne({ 'channels.channelId': targetChannel.id });
    if (config) {
      query.seriesSlug = config.slug;
    }
  }

  const entries = await ProgressEntry.find(query)
    .sort({ seriesSlug: 1, chapterNumber: 1, roleName: 1 });

  if (!entries.length) {
    return interaction.reply('📭 Vous n\'avez aucun chapitre enregistré.');
  }

  // Récupérer les configs pour tous les slugs
  const slugs = [...new Set(entries.map(e => e.seriesSlug))];
  const configs = await ChannelConfig.find({ slug: { $in: slugs } });
  const configMap = new Map(configs.map(c => [c.slug, c]));

  // Grouper par slug (série)
  const groupedBySlug = {};
  for (const entry of entries) {
    if (!groupedBySlug[entry.seriesSlug]) {
      groupedBySlug[entry.seriesSlug] = [];
    }
    groupedBySlug[entry.seriesSlug].push(entry);
  }

  const embed = new EmbedBuilder()
    .setTitle(`📋 Vos chapitres`)
    .setColor(BOT_COLOR)
    .setThumbnail(targetUser.displayAvatarURL())
    .setFooter({ text: `${entries.length} chapitre(s) • Chiisana Bot` })
    .setTimestamp();

  let fieldCount = 0;
  for (const [slug, slugEntries] of Object.entries(groupedBySlug)) {
    if (fieldCount >= 25) break;

    const config = configMap.get(slug);
    const serieName = config ? config.name : 'Série inconnue';

    const entriesList = slugEntries.slice(0, 10).map(e => {
      const emoji = ROLE_EMOJIS[e.roleName] || '🔹';
      return `${emoji} Ch.${e.chapterNumber} - ${e.roleName}`;
    }).join('\n');

    let value = entriesList;
    if (slugEntries.length > 10) {
      value += `\n*...et ${slugEntries.length - 10} autre(s)*`;
    }

    embed.addFields({
      name: `📚 ${serieName}`,
      value,
      inline: true
    });

    fieldCount++;
  }

  await interaction.reply({ embeds: [embed] });
}