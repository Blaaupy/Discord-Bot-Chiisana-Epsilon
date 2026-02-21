import { SlashCommandBuilder, EmbedBuilder } from 'discord.js';
import UserPaypal from '../models/UserPaypal.js';
import { BOT_COLOR } from '../config/constants.js';

export const data = new SlashCommandBuilder()
  .setName('mon_paypal')
  .setDescription('Voir votre adresse PayPal enregistrée');

export async function execute(interaction) {
  const userId = interaction.user.id;

  const userPaypal = await UserPaypal.findOne({ userId });

  if (!userPaypal) {
    const embed = new EmbedBuilder()
      .setTitle('📭 Aucun PayPal enregistré')
      .setDescription('Vous n\'avez pas encore enregistré votre adresse PayPal.\n\nUtilisez `/set_paypal` pour l\'ajouter.')
      .setColor(BOT_COLOR)
      .setFooter({ text: 'Chiisana Bot' })
      .setTimestamp();

    return interaction.reply({ embeds: [embed], flags: 64 });
  }

  const embed = new EmbedBuilder()
    .setTitle('📧 Votre PayPal')
    .setDescription(`Adresse enregistrée : ||${userPaypal.paypal}||`)
    .addFields(
      { name: 'Dernière modification', value: `<t:${Math.floor(new Date(userPaypal.lastUpdated).getTime() / 1000)}:R>`, inline: true }
    )
    .setColor(BOT_COLOR)
    .setFooter({ text: 'Utilisez /set_paypal pour modifier' })
    .setTimestamp();

  await interaction.reply({ embeds: [embed], flags: 64 });
}
