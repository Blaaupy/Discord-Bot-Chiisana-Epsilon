import { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } from 'discord.js';
import Assignment from '../models/Assignment.js';
import ChannelConfig from '../models/ChannelConfig.js';
import { ROLE_EMOJIS, BOT_COLOR } from '../config/constants.js';

export const data = new SlashCommandBuilder()
  .setName('assigner')
  .setDescription('Assigner un utilisateur à un rôle pour une série (affichage uniquement)')
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)

  .addChannelOption(option =>
    option.setName('salon')
      .setDescription('Le salon de la série')
      .setRequired(true)
  )

  .addStringOption(option =>
    option.setName('role')
      .setDescription('Le rôle à assigner')
      .setRequired(true)
      .addChoices(
        { name: 'Raws', value: 'RAWS' },
        { name: 'Traduction', value: 'TRAD' },
        { name: 'Clean', value: 'CLEAN' },
        { name: 'Edit', value: 'EDIT' },
        { name: 'Q-check', value: 'Q-CHECK' },
        { name: 'Q-edit', value: 'Q-EDIT' },
      )
  )

  .addUserOption(option =>
    option.setName('utilisateur')
      .setDescription('L\'utilisateur à assigner')
      .setRequired(true)
  );

export async function execute(interaction) {
  const channel = interaction.options.getChannel('salon');
  const role = interaction.options.getString('role');
  const targetUser = interaction.options.getUser('utilisateur');

  // MODIFIÉ: recherche dans le tableau channels
  const config = await ChannelConfig.findOne({ 'channels.channelId': channel.id });
  if (!config) {
    return interaction.reply('❌ Ce salon n\'est pas configuré.');
  }

  try {
    const existingAssignment = await Assignment.findOne({
      channelId: channel.id,
      roleName: role
    });

    let previousUser = null;
    if (existingAssignment) {
      previousUser = existingAssignment.userId;
      existingAssignment.userId = targetUser.id;
      existingAssignment.userName = targetUser.username;
      existingAssignment.assignedBy = interaction.user.id;
      existingAssignment.assignedAt = new Date();
      await existingAssignment.save();
    } else {
      const newAssignment = new Assignment({
        channelId: channel.id,
        roleName: role,
        userId: targetUser.id,
        userName: targetUser.username,
        assignedBy: interaction.user.id
      });
      await newAssignment.save();
    }

    const emoji = ROLE_EMOJIS[role] || '🔹';

    const embed = new EmbedBuilder()
      .setTitle('👤 Assignation enregistrée')
      .setDescription(`${emoji} **${role}** pour **${config.name}**`)
      .addFields(
        { name: 'Utilisateur', value: `<@${targetUser.id}>`, inline: true },
        { name: 'Série', value: config.name, inline: true }
      )
      .setColor(BOT_COLOR)
      .setFooter({ text: 'Chiisana Bot • Pour voir les assignations: /assignations' })
      .setTimestamp();

    if (previousUser) {
      embed.addFields({
        name: '📝 Note',
        value: `Remplace <@${previousUser}>`,
        inline: false
      });
    }

    await interaction.reply({ embeds: [embed] });

  } catch (error) {
    console.error(error);
    await interaction.reply('❌ Une erreur est survenue lors de l\'assignation.');
  }
}