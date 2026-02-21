import { SlashCommandBuilder, EmbedBuilder } from 'discord.js';
import ProgressEntry from '../models/ProgressEntry.js';
import ChannelConfig from '../models/ChannelConfig.js';
import GlobalRates from '../models/GlobalRates.js';
import { enforceRateLimit } from '../middleware/rateLimiter.js';
import { logProgressAction } from '../utils/auditLogger.js';
import { ROLE_EMOJIS, BOT_COLOR, DEFAULT_RATES } from '../config/constants.js';

// Channel dédié aux updates (depuis .env)
const UPDATES_CHANNEL = process.env.UPDATES_CHANNEL;

export const data = new SlashCommandBuilder()
  .setName('update')
  .setDescription('Update un travail sur un chapitre')

  .addChannelOption(option =>
    option.setName('salon')
      .setDescription('Le salon de la série')
      .setRequired(true)
  )

  .addNumberOption(option =>
    option.setName('chapitre')
      .setDescription('Numéro du chapitre')
      .setRequired(true)
  )

  .addStringOption(option =>
    option.setName('role')
      .setDescription('Le rôle effectué')
      .setRequired(true)
      .addChoices(
        { name: 'Raws', value: 'RAWS' },
        { name: 'Traduction', value: 'TRAD' },
        { name: 'Clean', value: 'CLEAN' },
        { name: 'Edit', value: 'EDIT' },
        { name: 'Q-check', value: 'Q-CHECK' },
        { name: 'Q-edit', value: 'Q-EDIT' },
      )
  );

export async function execute(interaction) {
  // ==========================================
  // 1. VÉRIFICATIONS RAPIDES (sans DB)
  // ==========================================

  // Vérifier que la commande est utilisée dans le bon salon
  if (UPDATES_CHANNEL) {
    // Convertir en tableau si plusieurs channels (séparés par virgule)
    const allowedChannels = UPDATES_CHANNEL.split(',').map(id => id.trim());
    
    if (!allowedChannels.includes(interaction.channel.id)) {
      return interaction.reply({
        content: '⛔ Cette commande ne peut être utilisée que dans un salon dédié aux updates.',
        flags: 64
      });
    }
  }

  // Rate limiting (vérification locale, rapide)
  const rateLimitOk = await enforceRateLimit(interaction, 'update');
  if (!rateLimitOk) return;

  // Récupérer les options
  const channel = interaction.options.getChannel('salon');
  const chapterNumber = interaction.options.getNumber('chapitre');
  const role = interaction.options.getString('role');

  // ==========================================
  // 2. VÉRIFICATIONS DB (plus lentes)
  // ==========================================

  // Vérifier que le salon est configuré
  const config = await ChannelConfig.findOne({ 'channels.channelId': channel.id });
    if (!config) {
      return interaction.reply('❌ Ce salon n\'est pas configuré.');
    }

  // Vérifier le chapitre minimum
  if (chapterNumber < config.minChapter) {
    return interaction.reply(`❌ Ce chapitre est trop ancien. Minimum : ${config.minChapter}`);
  }

  try {
    // Construire la requête de vérification d'existence
    // Si un slug existe, on vérifie par slug (pour lier les serveurs)
    let existingEntry;
    if (config.slug) {
      existingEntry = await ProgressEntry.findOne({
        seriesSlug: config.slug,
        chapterNumber,
        roleName: role
      });
    } else {
      existingEntry = await ProgressEntry.findOne({
        channelId: channel.id,
        chapterNumber,
        roleName: role
      });
    }

    // Si une entrée existe déjà, REFUSER l'enregistrement
    if (existingEntry) {
      const emoji = ROLE_EMOJIS[role] || '🔹';
      const serverInfo = config.slug ? ' (sur un serveur lié)' : '';
      return interaction.reply({
        content: `❌ ${emoji} **${role}** est déjà enregistré pour **${config.name}** chapitre **${chapterNumber}** par <@${existingEntry.userId}>${serverInfo}.\n\nUtilisez \`/supprimer\` d'abord si vous devez modifier cette entrée.`,
        flags: 64
      });
    }

    // Récupérer le taux global
    let globalRates = await GlobalRates.findOne({ key: 'global' });
    if (!globalRates) {
      globalRates = new GlobalRates({ rates: DEFAULT_RATES });
      await globalRates.save();
    }
    const rateApplied = globalRates.rates[role] ?? DEFAULT_RATES[role] ?? 0;

    const newEntry = new ProgressEntry({
      userId: interaction.user.id,
      userName: interaction.user.username,
      channelId: channel.id,
      seriesSlug: config.slug || undefined,
      roleName: role,
      chapterNumber,
      rateApplied
    });

    await newEntry.save();

    // ==========================================
    // RÉPONDRE IMMÉDIATEMENT À DISCORD
    // ==========================================
    const emoji = ROLE_EMOJIS[role] || '🔹';
    const replyMsg = `✅ **${config.name}** • Chapitre **${chapterNumber}** • ${emoji} **${role}**`;

    await interaction.reply(replyMsg);

    // ==========================================
    // OPÉRATIONS EN ARRIÈRE-PLAN
    // ==========================================

    // Log l'action (en arrière-plan)
    logProgressAction('update', interaction, {
      channelId: channel.id,
      chapterNumber,
      roleName: role,
      entryId: newEntry._id
    }).catch(err => console.error('Erreur log:', err));

    // Vérifier si le chapitre est complet (en arrière-plan)
    checkChapterComplete(channel.id, chapterNumber, config.name, interaction.client, config.slug).catch(err => {
      console.error('Erreur notification chapitre complet:', err);
    });

  } catch (error) {
    if (error.code === 11000) {
      await interaction.reply('⚠️ Ce rôle est déjà enregistré pour ce chapitre sur cette série.');
    } else {
      console.error(error);
      if (!interaction.replied) {
        await interaction.reply('❌ Une erreur est survenue.');
      }
    }
  }
}

/**
 * Vérifie si un chapitre est complet et envoie une notification
 * Fonction exécutée en arrière-plan
 */
async function checkChapterComplete(channelId, chapterNumber, mangaName, client, slug) {
  const ROLES = ['RAWS', 'TRAD', 'CLEAN', 'EDIT', 'Q-CHECK', 'Q-EDIT'];

  // Chercher les entrées par slug si disponible, sinon par channelId
  let entries;
  if (slug) {
    entries = await ProgressEntry.find({ seriesSlug: slug, chapterNumber });
  } else {
    entries = await ProgressEntry.find({ channelId, chapterNumber });
  }

  const filledRoles = entries.map(e => e.roleName);
  const allRolesFilled = ROLES.every(r => filledRoles.includes(r));

  if (allRolesFilled) {
    const contributors = entries.map(e => {
      const emoji = ROLE_EMOJIS[e.roleName] || '🔹';
      return `${emoji} **${e.roleName}** → <@${e.userId}>`;
    }).join('\n');

    const embed = new EmbedBuilder()
      .setTitle('🎉 Chapitre terminé !')
      .setDescription(`**<a:blue_slay:1473489925096607854> ${mangaName} <a:blue_slay:1473489925096607854>** • Chapitre **${chapterNumber}**\n\n${contributors}`)
      .setColor(BOT_COLOR)
      .setFooter({ text: 'Chiisana Bot' })
      .setTimestamp();

    const channel = await client.channels.fetch(channelId);
    if (channel) {
      await channel.send({ embeds: [embed] });
    }
  }
}