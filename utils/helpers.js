/**
 * Vérifie si une chaîne est une URL valide
 * @param {string} string - La chaîne à vérifier
 * @returns {boolean}
 */
export function isValidUrl(string) {
  try {
    new URL(string);
    return true;
  } catch (_) {
    return false;
  }
}

/**
 * Génère un ID unique
 * @returns {string}
 */
export function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

/**
 * Tronque un texte à une longueur donnée
 * @param {string} text - Le texte à tronquer
 * @param {number} maxLength - Longueur maximale
 * @returns {string}
 */
export function truncate(text, maxLength = 100) {
  if (text.length <= maxLength) return text;
  return text.substring(0, maxLength - 3) + '...';
}

/**
 * Formate un nombre en euros
 * @param {number} amount - Le montant
 * @returns {string}
 */
export function formatCurrency(amount) {
  return amount.toFixed(2) + '€';
}

/**
 * Divise un tableau en chunks
 * @param {Array} array - Le tableau à diviser
 * @param {number} size - La taille de chaque chunk
 * @returns {Array[]}
 */
export function chunk(array, size) {
  const chunks = [];
  for (let i = 0; i < array.length; i += size) {
    chunks.push(array.slice(i, i + size));
  }
  return chunks;
}

/**
 * Escape les caractères Discord
 * @param {string} text - Le texte à échapper
 * @returns {string}
 */
export function escapeDiscord(text) {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\*/g, '\\*')
    .replace(/_/g, '\\_')
    .replace(/~/g, '\\~')
    .replace(/`/g, '\\`')
    .replace(/\|/g, '\\|');
}

/**
 * Sanitize un input utilisateur contre les injections NoSQL
 * @param {any} input - L'input à sanitizer
 * @returns {any}
 */
export function sanitizeInput(input) {
  if (typeof input === 'string') {
    // Supprime les caractères dangereux pour MongoDB
    return input.replace(/[${}[\]\\]/g, '');
  }
  if (typeof input === 'object' && input !== null) {
    const sanitized = {};
    for (const [key, value] of Object.entries(input)) {
      sanitized[sanitizeInput(key)] = sanitizeInput(value);
    }
    return sanitized;
  }
  return input;
}

/**
 * Debounce une fonction
 * @param {Function} func - La fonction à debouncer
 * @param {number} wait - Le délai en ms
 * @returns {Function}
 */
export function debounce(func, wait) {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}
