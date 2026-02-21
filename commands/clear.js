import { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } from 'discord.js';
import ProgressEntry from '../models/ProgressEntry.js';
import ChannelConfig from '../models/ChannelConfig.js';
import { logClearAction } from '../utils/auditLogger.js';

export const data = new SlashCommandBuilder()
  .setName('vider')
  .setDescription('Supprimer toutes les entrées d\'un salon')
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)

  .addChannelOption(option =>
    option.setName('salon')
      .setDescription('Le salon à vider')
      .setRequired(true)
  )

  .addStringOption(option =>
    option.setName('confirmation')
      .setDescription('Tapez "CONFIRMER" pour valider la suppression')
      .setRequired(true)
  );

export async function execute(interaction) {
  const channel = interaction.options.getChannel('salon');
  const confirmation = interaction.options.getString('confirmation');

  if (confirmation !== 'CONFIRMER') {
    return interaction.reply('⚠️ Veuillez taper "CONFIRMER" pour valider la suppression de toutes les entrées.');
  }

  // MODIFIÉ: recherche dans le tableau channels
  const config = await ChannelConfig.findOne({ 'channels.channelId': channel.id });
  if (!config) {
    return interaction.reply('❌ Ce salon n\'est pas configuré.');
  }

  try {
    // ATTENTION: supprime les entrées de TOUS les serveurs liés (via slug)
    const result = await ProgressEntry.deleteMany({ seriesSlug: config.slug });

    await logClearAction(interaction, {
      channelId: channel.id,
      deletedCount: result.deletedCount,
      channelName: config.name
    });

    const embed = new EmbedBuilder()
      .setTitle('🧹 Entrées supprimées')
      .setDescription(`**${result.deletedCount}** entrée(s) supprimée(s) pour **${config.name}**\n\n⚠️ **Attention**: Les données ont été supprimées pour TOUS les serveurs liés.`)
      .addFields(
        { name: 'Salon', value: `<#${channel.id}>`, inline: true },
        { name: 'Supprimé par', value: `<@${interaction.user.id}>`, inline: true }
      )
      .setColor(0xFF5DD6)
      .setFooter({ text: 'Chiisana Bot' })
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  } catch (error) {
    console.error(error);
    await interaction.reply('❌ Une erreur est survenue lors de la suppression.');
  }
}