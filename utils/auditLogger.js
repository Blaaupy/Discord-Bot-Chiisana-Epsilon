import AuditLog from '../models/AuditLog.js';

/**
 * Logger d'audit pour toutes les actions critiques du bot
 */

/**
 * Log une action de configuration (setup/update_setup)
 * @param {string} action - 'setup' ou 'update_setup'
 * @param {import('discord.js').Interaction} interaction 
 * @param {Object} details - Détails de l'action
 */
export async function logConfigAction(action, interaction, details = {}) {
  return AuditLog.log({
    action,
    userId: interaction.user.id,
    userName: interaction.user.username,
    guildId: interaction.guild?.id || 'DM',
    channelId: details.channelId || interaction.channel?.id,
    details: {
      mangaName: details.mangaName,
      minChapter: details.minChapter,
      rates: details.rates
    },
    timestamp: new Date()
  });
}

/**
 * Log une action de progression (update/delete)
 * @param {string} action - 'update' ou 'delete'
 * @param {import('discord.js').Interaction} interaction 
 * @param {Object} details - Détails de l'action
 */
export async function logProgressAction(action, interaction, details = {}) {
  return AuditLog.log({
    action,
    userId: interaction.user.id,
    userName: interaction.user.username,
    guildId: interaction.guild?.id || 'DM',
    channelId: details.channelId,
    details: {
      chapterNumber: details.chapterNumber,
      roleName: details.roleName,
      previousUser: details.previousUser
    },
    targetId: details.entryId,
    timestamp: new Date()
  });
}

/**
 * Log une action de suppression massive (clear)
 * @param {import('discord.js').Interaction} interaction 
 * @param {Object} details - Détails de l'action
 */
export async function logClearAction(interaction, details = {}) {
  return AuditLog.log({
    action: 'clear',
    userId: interaction.user.id,
    userName: interaction.user.username,
    guildId: interaction.guild?.id || 'DM',
    channelId: details.channelId,
    details: {
      deletedCount: details.deletedCount,
      channelName: details.channelName
    },
    timestamp: new Date()
  });
}

/**
 * Log un changement de taux
 * @param {import('discord.js').Interaction} interaction 
 * @param {Object} details - Détails du changement
 */
export async function logRateChange(interaction, details = {}) {
  return AuditLog.log({
    action: 'rate_change',
    userId: interaction.user.id,
    userName: interaction.user.username,
    guildId: interaction.guild?.id || 'DM',
    channelId: details.channelId,
    details: {
      roleName: details.roleName,
      oldRate: details.oldRate,
      newRate: details.newRate,
      reason: details.reason
    },
    oldValue: details.oldRate,
    newValue: details.newRate,
    timestamp: new Date()
  });
}

/**
 * Log une assignation
 * @param {import('discord.js').Interaction} interaction 
 * @param {Object} details - Détails de l'assignation
 */
export async function logAssignAction(interaction, details = {}) {
  return AuditLog.log({
    action: 'assign',
    userId: interaction.user.id,
    userName: interaction.user.username,
    guildId: interaction.guild?.id || 'DM',
    channelId: details.channelId,
    details: {
      targetUserId: details.targetUserId,
      targetUserName: details.targetUserName,
      chapterNumber: details.chapterNumber,
      roleName: details.roleName
    },
    timestamp: new Date()
  });
}

/**
 * Log un backup automatique
 * @param {Object} details - Détails du backup
 */
export async function logBackupAction(details = {}) {
  return AuditLog.log({
    action: 'backup',
    userId: 'SYSTEM',
    userName: 'Chiisana Bot',
    guildId: 'SYSTEM',
    details: {
      filename: details.filename,
      success: details.success,
      collectionsCount: details.collectionsCount
    },
    timestamp: new Date()
  });
}

/**
 * Récupère les logs d'audit pour un channel
 * @param {string} channelId 
 * @param {number} limit 
 * @returns {Promise<Array>}
 */
export async function getChannelAuditLogs(channelId, limit = 50) {
  return AuditLog.find({ channelId })
    .sort({ timestamp: -1 })
    .limit(limit);
}

/**
 * Récupère les logs d'audit pour un utilisateur
 * @param {string} userId 
 * @param {number} limit 
 * @returns {Promise<Array>}
 */
export async function getUserAuditLogs(userId, limit = 50) {
  return AuditLog.find({ userId })
    .sort({ timestamp: -1 })
    .limit(limit);
}

export default {
  logConfigAction,
  logProgressAction,
  logClearAction,
  logRateChange,
  logAssignAction,
  logBackupAction,
  getChannelAuditLogs,
  getUserAuditLogs
};
