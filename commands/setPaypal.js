import { SlashCommandBuilder, EmbedBuilder } from 'discord.js';
import UserPaypal from '../models/UserPaypal.js';
import { BOT_COLOR } from '../config/constants.js';

export const data = new SlashCommandBuilder()
  .setName('set_paypal')
  .setDescription('Enregistrer votre adresse PayPal pour les paiements')
  .addStringOption(option =>
    option.setName('email')
      .setDescription('Votre adresse email PayPal')
      .setRequired(true)
  );

export async function execute(interaction) {
  const email = interaction.options.getString('email');
  const userId = interaction.user.id;
  const userName = interaction.user.username;

  // Validation basique de l'email
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return interaction.reply({
      content: '❌ Format d\'email invalide. Veuillez entrer une adresse email valide.',
      flags: 64
    });
  }

  // Upsert : créer ou mettre à jour
  await UserPaypal.findOneAndUpdate(
    { userId },
    { userId, userName, paypal: email, lastUpdated: new Date() },
    { upsert: true, new: true }
  );

  const embed = new EmbedBuilder()
    .setTitle('✅ PayPal enregistré')
    .setDescription(`Votre adresse PayPal a été enregistrée avec succès.`)
    .addFields(
      { name: '📧 Email', value: `||${email}||`, inline: true },
      { name: '👤 Compte', value: `<@${userId}>`, inline: true }
    )
    .setColor(BOT_COLOR)
    .setFooter({ text: 'Chiisana Bot' })
    .setTimestamp();

  await interaction.reply({ embeds: [embed], flags: 64 });
}
