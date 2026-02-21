import { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } from 'discord.js';
import ChannelConfig from '../models/ChannelConfig.js';
import { logConfigAction } from '../utils/auditLogger.js';
import { BOT_COLOR } from '../config/constants.js';

export const data = new SlashCommandBuilder()
  .setName('modifier_config')
  .setDescription('Modifier la configuration d\'une série')
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)

  .addChannelOption(option =>
    option.setName('salon')
      .setDescription('Le salon de la série à modifier')
      .setRequired(true)
  )

  .addStringOption(option =>
    option.setName('nom')
      .setDescription('Nouveau nom de la série')
      .setRequired(false)
  )

  .addNumberOption(option =>
    option.setName('chapitre_min')
      .setDescription('Nouveau numéro minimum de chapitre')
      .setRequired(false)
  );

export async function execute(interaction) {
  const channel = interaction.options.getChannel('salon');
  const newName = interaction.options.getString('nom');
  const newMinChapter = interaction.options.getNumber('chapitre_min');

  // MODIFIÉ: recherche dans le tableau channels
  const config = await ChannelConfig.findOne({ 'channels.channelId': channel.id });

  if (!config) {
    return interaction.reply('❌ Ce salon n\'est pas configuré.');
  }

  if (!newName && newMinChapter === null) {
    return interaction.reply('⚠️ Veuillez spécifier au moins un champ à modifier (nom ou chapitre_min).');
  }

  const oldValues = {
    name: config.name,
    minChapter: config.minChapter
  };

  if (newName) config.name = newName;
  if (newMinChapter !== null) config.minChapter = newMinChapter;

  try {
    await config.save();

    await logConfigAction('update_setup', interaction, {
      channelId: channel.id,
      mangaName: config.name,
      minChapter: config.minChapter,
      oldValues
    });

    // Afficher le nombre de serveurs liés
    const serversInfo = config.channels.length > 1 
      ? `\n🔗 **${config.channels.length} serveurs liés** - Les modifications s'appliquent à tous.`
      : '';

    const embed = new EmbedBuilder()
      .setTitle('⚙️ Configuration mise à jour')
      .setDescription(`La série **${config.name}** a été mise à jour.${serversInfo}`)
      .addFields(
        { name: 'Série', value: config.name, inline: true },
        { name: 'Salon', value: `<#${channel.id}>`, inline: true },
        { name: 'Chapitre minimum', value: config.minChapter.toString(), inline: true },
        { name: 'Slug', value: `**${config.slug}**`, inline: true }
      )
      .setColor(BOT_COLOR)
      .setFooter({ text: 'Chiisana Bot' })
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  } catch (error) {
    console.error(error);
    await interaction.reply('❌ Une erreur est survenue lors de la mise à jour.');
  }
}