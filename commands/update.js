import { SlashCommandBuilder } from 'discord.js';
import { enforceRateLimit } from '../middleware/rateLimiter.js';
import { logProgressAction } from '../utils/auditLogger.js';
import { ROLE_EMOJIS, DEFAULT_RATES } from '../config/constants.js';
import { buildCompleteEmbed } from '../builders/completeEmbed.js';
import Series from '../models/Series.js';
import Chapter from '../models/Chapter.js';
import Contribution from '../models/Contribution.js';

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
        { name: 'Raws',       value: 'RAWS'    },
        { name: 'Traduction', value: 'TRAD'    },
        { name: 'Clean',      value: 'CLEAN'   },
        { name: 'Edit',       value: 'EDIT'    },
        { name: 'Q-check',    value: 'Q-CHECK' },
        { name: 'Q-edit',     value: 'Q-EDIT'  },
      )
  );

export async function execute(interaction) {

  const UPDATES_CHANNEL = process.env.UPDATES_CHANNEL;

  // ==========================================
  // 1. QUICK CHECKS (no DB)
  // ==========================================

  if (UPDATES_CHANNEL) {
    const allowedChannels = UPDATES_CHANNEL.split(',').map(id => id.trim());
    if (!allowedChannels.includes(interaction.channel.id)) {
      return interaction.reply({
        content: '⛔ Cette commande ne peut être utilisée que dans un salon dédié aux updates.',
        flags: 64
      });
    }
  }

  const rateLimitOk = await enforceRateLimit(interaction, 'update');
  if (!rateLimitOk) return;

  const channel       = interaction.options.getChannel('salon');
  const chapterNumber = interaction.options.getNumber('chapitre');
  const role          = interaction.options.getString('role');

  // ==========================================
  // 2. DB CHECKS
  // ==========================================

  try {
    const series = await Series.findOne({ channelId: channel.id });
    if (!series) {
      return interaction.reply({
        content: '❌ Ce salon n\'est pas configuré. Utilisez `/setup` d\'abord.',
        flags: 64
      });
    }

    let chapter = await Chapter.findOne({
      seriesId: series._id,
      number: chapterNumber
    });

    // Create chapter if it doesn't exist yet
    if (!chapter) {
      chapter = new Chapter({
        seriesId: series._id,
        number:   chapterNumber,
        status:   'in_progress'
      });
      await chapter.save();
    }

    // Check for duplicate contribution
    const existing = await Contribution.findOne({
      chapterId: chapter._id,
      roleName:  role
    });

    if (existing) {
      const emoji = ROLE_EMOJIS[role] || '🔹';
      return interaction.reply({
        content: `❌ ${emoji} **${role}** est déjà enregistré pour **${series.name}** chapitre **${chapterNumber}** par <@${existing.userId}>.\n\nUtilisez \`/supprimer\` d\'abord si vous devez modifier cette entrée.`,
        flags: 64
      });
    }

    const emoji       = ROLE_EMOJIS[role] || '🔹';
    const rateApplied = DEFAULT_RATES[role] ?? 0;

    const contribution = new Contribution({
      chapterId: chapter._id,
      userId:    interaction.user.id,
      roleName:  role,
      rateApplied
    });

    await contribution.save();

    // ==========================================
    // 3. REPLY
    // ==========================================

    await interaction.reply(
      `✅ **${series.name}** • Chapitre **${chapterNumber}** • ${emoji} **${role}** • <@${interaction.user.id}>`
    );

    // ==========================================
    // 4. BACKGROUND OPERATIONS
    // ==========================================

    // Log the action (non-blocking)
    logProgressAction('update', interaction, {
      channelId:      channel.id,
      chapterNumber,
      roleName:       role,
      contributionId: contribution._id
    }).catch(err => console.error('Log error:', err));

    // Check if chapter is now complete (non-blocking)
    checkChapterComplete(
      chapter._id,
      chapterNumber,
      series.name,
      interaction.client
    ).catch(err => console.error('Chapter complete check error:', err));

  } catch (error) {
    // Duplicate key from DB index
    if (error.code === 11000) {
      await interaction.reply({
        content: '⚠️ Ce rôle est déjà enregistré pour ce chapitre.',
        flags: 64
      });
    } else {
      console.error(error);
      if (!interaction.replied) {
        await interaction.reply({
          content: '❌ Une erreur est survenue.',
          flags: 64
        });
      }
    }
  }
}

// ==========================================
// HELPER — Check if all roles are filled
// ==========================================
async function checkChapterComplete(chapterId, chapterNumber, seriesName, client) {
  const ROLES = ['RAWS', 'TRAD', 'CLEAN', 'EDIT', 'Q-CHECK', 'Q-EDIT'];
  const UPDATES_CHANNEL = process.env.UPDATES_CHANNEL;

  const contributions = await Contribution.find({ chapterId });
  const filledRoles   = contributions.map(c => c.roleName);
  const allDone       = ROLES.every(r => filledRoles.includes(r));

  if (!allDone) return;

  // Mark chapter as completed in DB
  await Chapter.findByIdAndUpdate(chapterId, { status: 'completed' });

  if (!UPDATES_CHANNEL) return;

  // Send completion embed to all notification channels
  const embed = buildCompleteEmbed(seriesName, chapterNumber, contributions);
  const notifChannels = UPDATES_CHANNEL.split(',').map(id => id.trim());

  for (const channelId of notifChannels) {
    const ch = await client.channels.fetch(channelId).catch(() => null);
    if (ch) await ch.send({ embeds: [embed] });
  }
}