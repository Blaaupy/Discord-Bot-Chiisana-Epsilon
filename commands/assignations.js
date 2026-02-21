import { SlashCommandBuilder, EmbedBuilder } from 'discord.js';
import Assignment from '../models/Assignment.js';
import ChannelConfig from '../models/ChannelConfig.js';
import { ROLE_EMOJIS, BOT_COLOR, ROLES } from '../config/constants.js';

export const data = new SlashCommandBuilder()
  .setName('assignations')
  .setDescription('Voir les assignations par rôle pour une série')

  .addChannelOption(option =>
    option.setName('salon')
      .setDescription('Le salon de la série (défaut: salon actuel)')
      .setRequired(false)
  );

export async function execute(interaction) {
  const targetChannel = interaction.options.getChannel('salon') || interaction.channel;

  // MODIFIÉ: recherche dans le tableau channels
  const config = await ChannelConfig.findOne({ 'channels.channelId': targetChannel.id });
  if (!config) {
    return interaction.reply('❌ Ce salon n\'est pas configuré.');
  }

  const assignments = await Assignment.find({ channelId: targetChannel.id });

  const roleList = [];
  for (const role of ROLES) {
    const assignment = assignments.find(a => a.roleName === role);
    const emoji = ROLE_EMOJIS[role] || '🔹';

    if (assignment) {
      roleList.push(`${emoji} **${role}** → <@${assignment.userId}>`);
    } else {
      roleList.push(`${emoji} **${role}** → *Non assigné*`);
    }
  }

  const embed = new EmbedBuilder()
    .setTitle(`📋 Assignations - ${config.name}`)
    .setDescription(roleList.join('\n'))
    .setColor(BOT_COLOR)
    .setFooter({ text: `${assignments.length}/${ROLES.length} rôle(s) assigné(s) • Chiisana Bot` })
    .setTimestamp();

  await interaction.reply({ embeds: [embed] });
}