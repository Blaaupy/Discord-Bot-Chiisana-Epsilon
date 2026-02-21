import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } from 'discord.js';
import GlobalRates from '../models/GlobalRates.js';
import { DEFAULT_RATES, ROLE_EMOJIS, ROLES } from '../config/constants.js';

export const data = new SlashCommandBuilder()
  .setName('aide')
  .setDescription('Afficher l\'aide et la liste des commandes du bot');

export async function execute(interaction) {
  // Vérifier si l'utilisateur est admin
  const isAdmin = interaction.member.permissions.has(PermissionFlagsBits.Administrator);

  // Récupérer les tarifs actuels
  let globalRates = await GlobalRates.findOne({ key: 'global' });
  const rates = globalRates?.rates ?? DEFAULT_RATES;

  const embed = new EmbedBuilder()
    .setTitle('📚 Aide - Chiisana Bot')
    .setDescription('Bot de gestion de scanlation avec suivi des paiements')
    .setColor(0xFF5DD6)
    .setFooter({ text: 'Chiisana Bot - Gestion de Scanlation' })
    .setTimestamp();

  // === COMMANDES COMMUNES ===
  embed.addFields(
    {
      name: '📝 Progression',
      value: [
        '`/update` - Ajouter une progression',
        '`/supprimer` - Supprimer une entrée',
      ].join('\n'),
      inline: false
    },
    {
      name: '📊 Consultation',
      value: [
        '`/status` - Avancement d\'une série',
        '`/bilan` - Votre bilan mensuel',
        '`/mes_chapitres` - Vos chapitres assignés',
        '`/classement` - Classement des contributeurs',
      ].join('\n'),
      inline: false
    },
    {
      name: '💰 Paiement',
      value: [
        '`/set_paypal` - Enregistrer votre PayPal',
        '`/mon_paypal` - Voir votre PayPal enregistré',
      ].join('\n'),
      inline: false
    }
  );

  // === COMMANDES ADMIN ===
  if (isAdmin) {
    embed.addFields(
      {
        name: '⚙️ Configuration (Admin)',
        value: [
          '`/configurer` - Configurer un salon',
          '`/modifier_config` - Modifier la configuration',
          '`/assigner` - Assigner un rôle à une série',
          '`/tarifs` - Voir les tarifs actuels',
          '`/update_tarif` - Modifier les tarifs',
          '`/vider` - Supprimer toutes les entrées ⚠️',
        ].join('\n'),
        inline: false
      },
      {
        name: '📈 Administration (Admin)',
        value: [
          '`/series` - Toutes les séries',
          '`/historique` - Historique d\'un chapitre',
          '`/statistiques` - Statistiques globales',
          '`/exporter` - Exporter les paiements (CSV)',
          '`/paiements` - Liste des paiements à effectuer',
          '`/admin_bilan` - Bilan d\'un utilisateur',
          '`/admin_chapitres` - Gérer les chapitres d\'un utilisateur',
        ].join('\n'),
        inline: false
      }
    );
  }

  // === RÔLES (tarifs dynamiques depuis la BD) ===
  const roleDescriptions = {
    'RAWS': 'Scans bruts',
    'TRAD': 'Traduction',
    'CLEAN': 'Nettoyage',
    'EDIT': 'Édition',
    'Q-CHECK': 'Vérification',
    'Q-EDIT': 'Édition finale'
  };

  const rolesList = ROLES.map(role => {
    const emoji = ROLE_EMOJIS[role] || '🔹';
    const rate = rates[role] ?? 0;
    return `• **${role}** - ${roleDescriptions[role]} (${rate.toFixed(2)}€)`;
  }).join('\n');

  embed.addFields(
    {
      name: '🎭 Rôles Disponibles',
      value: rolesList,
      inline: false
    },
    {
      name: '💡 Comment Utiliser',
      value: [
        '1. Utilisez `/enregistrer` pour ajouter votre travail',
        '2. Consultez `/avancement` pour voir la progression',
        '3. Utilisez `/bilan` pour voir vos gains mensuels',
      ].join('\n'),
      inline: false
    }
  );

  await interaction.reply({ embeds: [embed], flags: 64 });
}
