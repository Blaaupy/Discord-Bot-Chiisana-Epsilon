import { TIMEZONE } from '../config/constants.js';

/**
 * Formate une date en format complet français
 * @param {Date|string} date - La date à formater
 * @returns {string} Date formatée (ex: "15/01/2025 à 14:30")
 */
export function formatDate(date) {
  return new Date(date).toLocaleString('fr-FR', {
    timeZone: TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  });
}

/**
 * Formate une date en format court
 * @param {Date|string} date - La date à formater
 * @returns {string} Date formatée (ex: "15/01/2025")
 */
export function formatDateShort(date) {
  return new Date(date).toLocaleDateString('fr-FR', {
    timeZone: TIMEZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  });
}

/**
 * Retourne le début et la fin d'un mois donné
 * @param {number} year - Année
 * @param {number} month - Mois (0-11)
 * @returns {{start: Date, end: Date}}
 */
export function getMonthRange(year, month) {
  const start = new Date(Date.UTC(year, month, 1, 0, 0, 0));
  const end = new Date(Date.UTC(year, month + 1, 1, 0, 0, 0));
  return { start, end };
}

/**
 * Formate un mois en label français
 * @param {number} year - Année
 * @param {number} month - Mois (0-11)
 * @returns {string} Label formaté (ex: "janvier 2025")
 */
export function formatMonthLabel(year, month) {
  const date = new Date(Date.UTC(year, month, 1));
  return date.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
}

/**
 * Noms des mois en français
 */
export const MONTH_NAMES = [
  'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'
];

/**
 * Obtient le nom du mois en français
 * @param {number} month - Mois (1-12)
 * @returns {string} Nom du mois
 */
export function getMonthName(month) {
  return MONTH_NAMES[month - 1] || 'Inconnu';
}

/**
 * Calcule la différence en jours entre deux dates
 * @param {Date} date1
 * @param {Date} date2
 * @returns {number} Nombre de jours
 */
export function daysDifference(date1, date2) {
  const oneDay = 24 * 60 * 60 * 1000;
  return Math.round(Math.abs((date1 - date2) / oneDay));
}
