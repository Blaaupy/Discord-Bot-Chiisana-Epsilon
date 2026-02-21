import { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } from 'discord.js';
import GlobalRates from '../models/GlobalRates.js';
import { DEFAULT_RATES, ROLE_EMOJIS, BOT_COLOR, ROLES } from '../config/constants.js';

export const data = new SlashCommandBuilder()
  .setName('tarifs')
  .setDescription('Voir les tarifs de paiement actuels');

export async function execute(interaction) {
  // Récupérer les tarifs globaux
  let globalRates = await GlobalRates.findOne({ key: 'global' });

  // Si pas encore initialisé, créer avec les valeurs par défaut
  if (!globalRates) {
    globalRates = new GlobalRates({ rates: DEFAULT_RATES });
    await globalRates.save();
  }

  const rates = globalRates.rates;

  // Construire la liste des tarifs
  const ratesList = ROLES.map(r => {
    const emoji = ROLE_EMOJIS[r] || '🔹';
    const rate = rates[r] ?? DEFAULT_RATES[r] ?? 0;
    return `${emoji} **${r}** → **${rate.toFixed(2)}€**`;
  }).join('\n');

  const embed = new EmbedBuilder()
    .setTitle('💰 Tarifs de paiement')
    .setDescription(ratesList)
    .setColor(BOT_COLOR)
    .addFields({
      name: '💡 Modifier les tarifs',
      value: 'Utilisez `/update_tarif` pour modifier les tarifs.',
      inline: false
    })
    .setFooter({ text: 'Chiisana Bot' })
    .setTimestamp();

  await interaction.reply({ embeds: [embed] });
}
