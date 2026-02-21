// commands/series.js
import { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } from 'discord.js';
import ChannelConfig from '../models/ChannelConfig.js';
import ProgressEntry from '../models/ProgressEntry.js';
import { ROLE_EMOJIS, BOT_COLOR, ROLES } from '../config/constants.js';

export const data = new SlashCommandBuilder()
  .setName('series')
  .setDescription('Voir toutes les séries')
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator);

export async function execute(interaction) {
  const configs = await ChannelConfig.find().sort({ name: 1 });

  if (!configs.length) {
    return interaction.reply('📭 Aucune série configurée.');
  }

  const embeds = [];

  for (const config of configs.slice(0, 10)) {
    // Récupérer la progression
    const statusResults = {};
    for (const role of ROLES) {
      const entry = await ProgressEntry.findOne({ 
        seriesSlug: config.slug, 
        roleName: role 
      }).sort({ chapterNumber: -1 });
      
      statusResults[role] = entry ? entry.chapterNumber : config.minChapter;
    }

    const descriptionLines = [`### 📚 ${config.name}`];
    
    // Afficher les serveurs liés
    if (config.channels.length > 1) {
      descriptionLines.push(`🔗 **${config.channels.length} serveurs liés**`);
    }
    
    descriptionLines.push(`*Slug: \`${config.slug}\`*`, '');

    for (const role of ROLES) {
      const emoji = ROLE_EMOJIS[role] || '🔹';
      descriptionLines.push(`${emoji} **${role}** → ${statusResults[role]}`);
    }

    const embed = new EmbedBuilder()
      .setDescription(descriptionLines.join('\n'))
      .setColor(BOT_COLOR)
      .setFooter({ text: `Créée le ${config.createdAt.toLocaleDateString('fr-FR')}` });

    embeds.push(embed);
  }

  if (configs.length > 10) {
    embeds[embeds.length - 1].addFields({
      name: '📋 Autres séries',
      value: `...et ${configs.length - 10} autre(s) série(s)`,
      inline: false
    });
  }

  await interaction.reply({ embeds });
}