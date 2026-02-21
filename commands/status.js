import { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import ChannelConfig from '../models/ChannelConfig.js';
import configRoles from '../config/roles.js';
import ProgressEntry from '../models/ProgressEntry.js';
import { ROLE_EMOJIS, BOT_COLOR } from '../config/constants.js';

export const data = new SlashCommandBuilder()
  .setName('status')
  .setDescription('Voir l\'avancement d\'une série')

  .addChannelOption(option =>
    option.setName('salon')
      .setDescription('Le salon Discord à vérifier (défaut: salon actuel)')
      .setRequired(false)
  );

export async function execute(interaction) {
  const targetChannel = interaction.options.getChannel('salon') || interaction.channel;

  // Chercher la série qui contient ce channel
  // Avec la nouvelle architecture, on cherche dans le tableau 'channels'
  const config = await ChannelConfig.findOne({ 'channels.channelId': targetChannel.id });
  
  if (!config) {
    return interaction.reply('❌ Ce salon n\'est pas configuré.');
  }

  // Récupération du dernier chapitre par rôle
  // Les données sont GLOBALES (tous serveurs confondus via le slug)
  const statusResults = {};
  for (const role of configRoles.Roles) {
    const entry = await ProgressEntry.findOne({ 
      seriesSlug: config.slug, 
      roleName: role 
    }).sort({ chapterNumber: -1 });
    
    statusResults[role] = entry ? entry.chapterNumber : config.minChapter;
  }

  // Construction de l'embed
  const descriptionLines = [
    `## <a:blue_slay:1473489925096607854> ${config.name} <a:blue_slay:1473489925096607854>`,
    ``,
    `### 💠 Progression :`,
    ``
  ];

  for (const role of configRoles.Roles) {
    const emoji = ROLE_EMOJIS[role] || '🔹';
    descriptionLines.push(`${emoji} **${role}** → ${statusResults[role]}`);
  }

  // Ajouter info multi-serveurs si applicable
  if (config.channels.length > 1) {
    descriptionLines.push(``, `🔗 **${config.channels.length} serveurs liés**`);
  }

  const embed = new EmbedBuilder()
    .setDescription(descriptionLines.join('\n'))
    .setColor(BOT_COLOR)
    .setFooter({ text: 'Chiisana Bot' })
    .setTimestamp();

  // Boutons pour ouvrir les logs
  const row = new ActionRowBuilder();
  const rolesToDisplay = configRoles.Roles.slice(1, 6); // TRAD, CLEAN, EDIT, Q-CHECK, Q-EDIT
  for (const role of rolesToDisplay) {
    row.addComponents(
      new ButtonBuilder()
        .setCustomId(`show_logs|${targetChannel.id}|${role}|0`)
        .setLabel(role)
        .setStyle(ButtonStyle.Primary)
    );
  }

  await interaction.reply({ embeds: [embed], components: [row] });
}