// commands/lier.js
import { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } from 'discord.js';
import ChannelConfig from '../models/ChannelConfig.js';
import { BOT_COLOR } from '../config/constants.js';

export const data = new SlashCommandBuilder()
  .setName('lier')
  .setDescription('Lier un salon à une série existante (multi-serveurs)')
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)

  .addChannelOption(option =>
    option.setName('salon')
      .setDescription('Le salon Discord à lier')
      .setRequired(true)
  )

  .addStringOption(option =>
    option.setName('slug')
      .setDescription('Le slug de la série existante')
      .setRequired(true)
  );

export async function execute(interaction) {
  const channel = interaction.options.getChannel('salon');
  const slugInput = interaction.options.getString('slug');
  const slug = slugInput.toLowerCase().replace(/[^a-z0-9_]/g, '_');

  // Vérifier si le channel est déjà utilisé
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

  // Trouver la série existante
  const config = await ChannelConfig.findBySlug(slug);
  if (!config) {
    const errorEmbed = new EmbedBuilder()
      .setTitle('❌ Série introuvable')
      .setDescription(`Aucune série trouvée avec le slug **${slug}**.\n\nVérifiez le slug ou utilisez \`/configurer\` pour créer une nouvelle série.`)
      .setColor(0xFF0000)
      .setFooter({ text: 'Chiisana Bot' })
      .setTimestamp();

    return interaction.reply({ embeds: [errorEmbed] });
  }

  // Ajouter le channel à la série
  config.channels.push({
    channelId: channel.id,
    guildId: interaction.guild.id,
    guildName: interaction.guild.name
  });
  await config.save();

  const successEmbed = new EmbedBuilder()
    .setTitle('✅ Salon lié')
    .setDescription(`Le salon <#${channel.id}> a été lié à la série **${config.name}**.`)
    .addFields(
      { name: '📖 Chapitre minimum', value: `${config.minChapter}`, inline: true },
      { name: '🔗 Slug', value: `**${slug}**`, inline: true },
      { name: '🌐 Serveurs liés', value: `${config.channels.length}`, inline: true }
    )
    .setColor(BOT_COLOR)
    .setFooter({ text: 'Chiisana Bot' })
    .setTimestamp();

  await interaction.reply({ embeds: [successEmbed] });
}