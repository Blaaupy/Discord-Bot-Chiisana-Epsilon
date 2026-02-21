import { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } from 'discord.js';
import GlobalRates from '../models/GlobalRates.js';
import { logRateChange } from '../utils/auditLogger.js';
import { DEFAULT_RATES, ROLE_EMOJIS, BOT_COLOR, ROLES } from '../config/constants.js';

export const data = new SlashCommandBuilder()
  .setName('update_tarif')
  .setDescription('Modifier les tarifs de paiement')
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)

  .addNumberOption(option =>
    option.setName('raws')
      .setDescription('Tarif RAWS (€/chapitre)')
      .setRequired(false)
  )

  .addNumberOption(option =>
    option.setName('trad')
      .setDescription('Tarif TRAD (€/chapitre)')
      .setRequired(false)
  )

  .addNumberOption(option =>
    option.setName('clean')
      .setDescription('Tarif CLEAN (€/chapitre)')
      .setRequired(false)
  )

  .addNumberOption(option =>
    option.setName('edit')
      .setDescription('Tarif EDIT (€/chapitre)')
      .setRequired(false)
  )

  .addNumberOption(option =>
    option.setName('q_check')
      .setDescription('Tarif Q-CHECK (€/chapitre)')
      .setRequired(false)
  )

  .addNumberOption(option =>
    option.setName('q_edit')
      .setDescription('Tarif Q-EDIT (€/chapitre)')
      .setRequired(false)
  );

export async function execute(interaction) {
  // Récupérer les tarifs actuels
  let globalRates = await GlobalRates.findOne({ key: 'global' });
  if (!globalRates) {
    globalRates = new GlobalRates({ rates: DEFAULT_RATES });
  }

  const oldRates = { ...globalRates.rates };
  const changes = [];
  const roleMapping = {
    'raws': 'RAWS',
    'trad': 'TRAD',
    'clean': 'CLEAN',
    'edit': 'EDIT',
    'q_check': 'Q-CHECK',
    'q_edit': 'Q-EDIT'
  };

  // Vérifier chaque option
  for (const [optionName, roleName] of Object.entries(roleMapping)) {
    const newRate = interaction.options.getNumber(optionName);
    if (newRate !== null) {
      if (newRate < 0) {
        return interaction.reply(`❌ Le tarif pour ${roleName} ne peut pas être négatif.`);
      }

      const oldRate = oldRates[roleName] ?? DEFAULT_RATES[roleName] ?? 0;
      globalRates.rates[roleName] = newRate;

      changes.push({
        role: roleName,
        oldRate,
        newRate
      });
    }
  }

  // Si aucun changement
  if (changes.length === 0) {
    return interaction.reply('⚠️ Aucun tarif spécifié. Utilisez les options pour définir les nouveaux tarifs.');
  }

  // Sauvegarder
  globalRates.lastUpdated = new Date();
  globalRates.updatedBy = interaction.user.id;
  await globalRates.save();

  // Log les changements
  for (const change of changes) {
    await logRateChange(interaction, {
      channelId: 'global',
      roleName: change.role,
      oldRate: change.oldRate,
      newRate: change.newRate
    });
  }

  // Construire l'embed de réponse
  const changesList = changes.map(c => {
    const emoji = ROLE_EMOJIS[c.role] || '🔹';
    const diff = c.newRate - c.oldRate;
    const diffStr = diff >= 0 ? `+${diff.toFixed(2)}€` : `${diff.toFixed(2)}€`;
    return `${emoji} **${c.role}**: ${c.oldRate.toFixed(2)}€ → ${c.newRate.toFixed(2)}€ (${diffStr})`;
  }).join('\n');

  const embed = new EmbedBuilder()
    .setTitle('💱 Tarifs modifiés')
    .setDescription(changesList)
    .setColor(BOT_COLOR)
    .addFields({
      name: '📊 Tarifs actuels',
      value: ROLES.map(r => {
        const emoji = ROLE_EMOJIS[r] || '🔹';
        return `${emoji} ${r}: **${globalRates.rates[r]?.toFixed(2) ?? '0.00'}€**`;
      }).join('\n'),
      inline: false
    })
    .setFooter({ text: `${changes.length} tarif(s) modifié(s) • Chiisana Bot` })
    .setTimestamp();

  await interaction.reply({ embeds: [embed] });
}
