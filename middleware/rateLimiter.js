import { RATE_LIMIT_WINDOW, RATE_LIMIT_MAX_ACTIONS } from '../config/constants.js';

/**
 * Rate Limiter pour les commandes Discord
 * Utilise un Map en mémoire pour suivre les actions par utilisateur
 * 
 * Les administrateurs sont exemptés de rate limiting pour les actions de configuration
 */

// Actions de configuration exemptées pour les admins
const ADMIN_EXEMPT_ACTIONS = ['setup', 'update_setup', 'rate_change', 'clear', 'assign'];

// Stockage en mémoire des actions
const userActions = new Map();

/**
 * Vérifie si un utilisateur est rate-limité
 * @param {string} userId - L'ID de l'utilisateur
 * @param {string} actionType - Le type d'action (ex: 'update', 'delete')
 * @param {boolean} isAdmin - Si l'utilisateur est administrateur
 * @returns {{allowed: boolean, remaining: number, resetTime: number}}
 */
export function checkRateLimit(userId, actionType = 'default', isAdmin = false) {
  // Les admins sont exemptés pour les actions de configuration
  if (isAdmin && ADMIN_EXEMPT_ACTIONS.includes(actionType)) {
    return {
      allowed: true,
      remaining: Infinity,
      resetTime: Date.now() + RATE_LIMIT_WINDOW
    };
  }

  const key = `${userId}:${actionType}`;
  const now = Date.now();

  // Récupérer ou créer l'entrée utilisateur
  let userEntry = userActions.get(key);

  if (!userEntry) {
    userEntry = { count: 0, resetTime: now + RATE_LIMIT_WINDOW };
    userActions.set(key, userEntry);
  }

  // Vérifier si la fenêtre a expiré
  if (now > userEntry.resetTime) {
    userEntry = { count: 0, resetTime: now + RATE_LIMIT_WINDOW };
    userActions.set(key, userEntry);
  }

  // Vérifier la limite
  if (userEntry.count >= RATE_LIMIT_MAX_ACTIONS) {
    const remaining = Math.ceil((userEntry.resetTime - now) / 1000);
    return {
      allowed: false,
      remaining,
      resetTime: userEntry.resetTime
    };
  }

  // Incrémenter le compteur
  userEntry.count++;

  return {
    allowed: true,
    remaining: RATE_LIMIT_MAX_ACTIONS - userEntry.count,
    resetTime: userEntry.resetTime
  };
}

/**
 * Obtient le statut de rate limiting pour un utilisateur
 * @param {string} userId - L'ID de l'utilisateur
 * @param {string} actionType - Le type d'action
 * @returns {{count: number, max: number, resetTime: number}}
 */
export function getRateLimitStatus(userId, actionType = 'default') {
  const key = `${userId}:${actionType}`;
  const userEntry = userActions.get(key);

  if (!userEntry || Date.now() > userEntry.resetTime) {
    return {
      count: 0,
      max: RATE_LIMIT_MAX_ACTIONS,
      resetTime: Date.now() + RATE_LIMIT_WINDOW
    };
  }

  return {
    count: userEntry.count,
    max: RATE_LIMIT_MAX_ACTIONS,
    resetTime: userEntry.resetTime
  };
}

/**
 * Nettoie les entrées expirées (à exécuter périodiquement)
 */
export function cleanupExpiredEntries() {
  const now = Date.now();
  for (const [key, entry] of userActions.entries()) {
    if (now > entry.resetTime) {
      userActions.delete(key);
    }
  }
}

// Nettoyage automatique toutes les 5 minutes
setInterval(cleanupExpiredEntries, 5 * 60 * 1000);

/**
 * Middleware pour vérifier le rate limiting
 * @param {import('discord.js').Interaction} interaction 
 * @param {string} actionType 
 * @returns {Promise<boolean>} - true si autorisé, false sinon
 */
export async function enforceRateLimit(interaction, actionType = 'default') {
  // Vérifier si l'utilisateur est admin
  const isAdmin = interaction.member?.permissions?.has('Administrator') ?? false;

  const result = checkRateLimit(interaction.user.id, actionType, isAdmin);

  if (!result.allowed) {
    await interaction.reply({
      content: `⏱️ Veuillez patienter ${result.remaining} seconde(s) avant de refaire cette action.`,
      flags: 64
    });
    return false;
  }

  return true;
}

export default {
  checkRateLimit,
  getRateLimitStatus,
  enforceRateLimit,
  cleanupExpiredEntries,
  ADMIN_EXEMPT_ACTIONS
};
