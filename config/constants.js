export const BOT_NAME = 'Chiisana Bot';
export const BOT_COLOR = 0xFF5DD6;
export const TIMEZONE = 'Europe/Paris';

// Rate Limiting
export const RATE_LIMIT_WINDOW = 60 * 1000; // 1 minute en ms
export const RATE_LIMIT_MAX_ACTIONS = 10;   // Max 10 actions par minute

// Backup
export const BACKUP_RETENTION_DAYS = 7;
export const BACKUP_INTERVAL_HOURS = 24;

// Pagination
export const PAGE_SIZE = 20;
export const MAX_EMBEDS_PER_MESSAGE = 10;

// Rôles et taux par défaut
export const ROLES = ['RAWS', 'TRAD', 'CLEAN', 'EDIT', 'Q-CHECK', 'Q-EDIT'];
export const DEFAULT_RATES = {
  'RAWS': 0.00,
  'TRAD': 0.40,
  'CLEAN': 0.20,
  'EDIT': 0.40,
  'Q-CHECK': 0.20,
  'Q-EDIT': 0.20
};

// Emojis pour les rôles
export const ROLE_EMOJIS = {
  'RAWS': '🔹',
  'TRAD': '🔹',
  'CLEAN': '🔹',
  'EDIT': '🔹',
  'Q-CHECK': '🔹',
  'Q-EDIT': '🔹'
};
