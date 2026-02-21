// commands/setup.js
import { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } from 'discord.js';
import ChannelConfig from '../models/ChannelConfig.js';
import { logConfigAction } from '../utils/auditLogger.js';
import { BOT_COLOR } from '../config/constants.js';

export const data = new SlashCommandBuilder()
  .setName('configurer')
  .setDescription('Configurer un nouveau salon pour une série')
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)

  .addChannelOption(option =>
    option.setName('salon')
      .setDescription('Le salon Discord lié à la série')
      .setRequired(true)
  )

  .addStringOption(option =>
    option.setName('nom')
      .setDescription('Le nom de la série')
      .setRequired(true)
  )

  .addNumberOption(option =>
    option.setName('chapitre_min')
      .setDescription('Numéro du premier chapitre suivi')
      .setRequired(true)
  )

  .addStringOption(option =>
    option.setName('slug')
      .setDescription('Identifiant unique pour la série (ex: jewel_witches)')
      .setRequired(true)
  );

export async function execute(interaction) {
  const channel = interaction.options.getChannel('salon');
  const name = interaction.options.getString('nom');
  const minChapter = interaction.options.getNumber('chapitre_min');
  const slugInput = interaction.options.getString('slug');
  const slug = slugInput.toLowerCase().replace(/[^a-z0-9_]/g, '_');

  // Vérifier si le slug existe déjà
  const existingConfig = await ChannelConfig.findBySlug(slug);
  
  if (existingConfig) {
    // Vérifier si ce channel est déjà dans la liste
    const channelExists = existingConfig.channels.find(c => c.channelId === channel.id);
    
    if (channelExists) {
      const errorEmbed = new EmbedBuilder()
        .setTitle('⚠️ Salon déjà lié')
        .setDescription(`Ce salon est déjà lié à la série **${existingConfig.name}**.`)
        .setColor(0xFFAA00)
        .setFooter({ text: 'Chiisana Bot' })
        .setTimestamp();

      return interaction.reply({ embeds: [errorEmbed] });
    }

    // Ajouter ce channel à la série existante
    existingConfig.channels.push({
      channelId: channel.id,
      guildId: interaction.guild.id,
      guildName: interaction.guild.name
    });
    await existingConfig.save();

    const successEmbed = new EmbedBuilder()
      .setTitle('✅ Salon lié')
      .setDescription(`Le salon <#${channel.id}> a été lié à la série **${existingConfig.name}**.\n\nCette série est maintenant partagée entre **${existingConfig.channels.length}** serveurs.`)
      .setColor(BOT_COLOR)
      .setFooter({ text: 'Chiisana Bot' })
      .setTimestamp();

    return interaction.reply({ embeds: [successEmbed] });
  }

  // Vérifier si le channel est déjà utilisé dans une autre série
  const existingChannel = await ChannelConfig.findByChannelId(channel.id);
  if (existingChannel) {
    const errorEmbed = new EmbedBuilder()
      .setTitle('⚠️ Salon déjà configuré')
      .setDescription(`Ce salon est déjà configuré pour la série **${existingChannel.name}**.`)
      .setColor(0xFFAA00)
      .setFooter({ text: 'Chiisana Bot' })
      .setTimestamp();

    return interaction.reply({ embeds: [errorEmbed] });
  }

  // Créer une nouvelle série
  const newConfig = new ChannelConfig({
    slug,
    name,
    minChapter,
    channels: [{
      channelId: channel.id,
      guildId: interaction.guild.id,
      guildName: interaction.guild.name
    }],
    createdBy: interaction.user.id
  });

  try {
    await newConfig.save();

    await logConfigAction('setup', interaction, {
      channelId: channel.id,
      mangaName: name,
      minChapter,
      slug
    });

    const successEmbed = new EmbedBuilder()
      .setTitle('✅ Série configurée')
      .setDescription(`La série **${name}** a été créée avec succès !`)
      .addFields(
        { name: '📁 Salon', value: `<#${channel.id}>`, inline: true },
        { name: '📖 Chapitre minimum', value: `${minChapter}`, inline: true },
        { name: '🔗 Slug', value: `**${slug}**`, inline: true }
      )
      .setColor(BOT_COLOR)
      .setFooter({ text: 'Astuce: Utilisez le même slug sur un autre serveur pour lier les données' })
      .setTimestamp();

    await interaction.reply({ embeds: [successEmbed] });
  } catch (error) {
    console.error(error);
    
    const errorEmbed = new EmbedBuilder()
      .setTitle('❌ Erreur')
      .setDescription('Une erreur est survenue lors de la configuration.')
      .setColor(0xFF0000)
      .setFooter({ text: 'Chiisana Bot' })
      .setTimestamp();

    await interaction.reply({ embeds: [errorEmbed] });
  }
}