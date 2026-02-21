import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import { BACKUP_RETENTION_DAYS } from '../config/constants.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const BACKUP_DIR = path.join(__dirname, '..', 'backups');

/**
 * Crée le dossier de backup s'il n'existe pas
 */
function ensureBackupDir() {
  if (!fs.existsSync(BACKUP_DIR)) {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
  }
}

/**
 * Génère un nom de fichier de backup
 * @returns {string}
 */
function generateBackupFilename() {
  const date = new Date();
  const timestamp = date.toISOString().replace(/[:.]/g, '-').slice(0, 19);
  return `backup_${timestamp}.json`;
}

/**
 * Exporte une collection MongoDB en JSON
 * @param {string} collectionName - Nom de la collection
 * @returns {Promise<Array>}
 */
async function exportCollection(collectionName) {
  const collection = mongoose.connection.collection(collectionName);
  const documents = await collection.find({}).toArray();
  return documents;
}

/**
 * Crée un backup complet de la base de données
 * @returns {Promise<{success: boolean, filename: string, error?: string}>}
 */
export async function createBackup() {
  ensureBackupDir();

  try {
    const collections = await mongoose.connection.db.listCollections().toArray();
    const backup = {
      timestamp: new Date().toISOString(),
      version: '2.0.0',
      collections: {}
    };

    for (const { name } of collections) {
      console.log(`📦 Export de la collection: ${name}`);
      backup.collections[name] = await exportCollection(name);
    }

    const filename = generateBackupFilename();
    const filepath = path.join(BACKUP_DIR, filename);

    fs.writeFileSync(filepath, JSON.stringify(backup, null, 2), 'utf-8');

    console.log(`✅ Backup créé: ${filename}`);

    // Nettoyer les vieux backups
    await cleanOldBackups();

    return { success: true, filename, filepath };
  } catch (error) {
    console.error('❌ Erreur lors du backup:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Supprime les backups plus anciens que BACKUP_RETENTION_DAYS
 */
async function cleanOldBackups() {
  ensureBackupDir();

  const files = fs.readdirSync(BACKUP_DIR);
  const now = Date.now();
  const maxAge = BACKUP_RETENTION_DAYS * 24 * 60 * 60 * 1000;

  let deleted = 0;

  for (const file of files) {
    if (!file.startsWith('backup_') || !file.endsWith('.json')) continue;

    const filepath = path.join(BACKUP_DIR, file);
    const stats = fs.statSync(filepath);

    if (now - stats.mtimeMs > maxAge) {
      fs.unlinkSync(filepath);
      deleted++;
      console.log(`🗑️ Backup supprimé: ${file}`);
    }
  }

  if (deleted > 0) {
    console.log(`🧹 ${deleted} backup(s) ancien(s) supprimé(s)`);
  }
}

/**
 * Liste tous les backups disponibles
 * @returns {Array<{filename: string, size: number, date: Date}>}
 */
export function listBackups() {
  ensureBackupDir();

  const files = fs.readdirSync(BACKUP_DIR);

  return files
    .filter(f => f.startsWith('backup_') && f.endsWith('.json'))
    .map(filename => {
      const filepath = path.join(BACKUP_DIR, filename);
      const stats = fs.statSync(filepath);
      return {
        filename,
        filepath,
        size: stats.size,
        date: stats.mtime
      };
    })
    .sort((a, b) => b.date - a.date);
}

/**
 * Restaure un backup spécifique
 * @param {string} filename - Nom du fichier de backup
 * @returns {Promise<{success: boolean, restored: number, error?: string}>}
 */
export async function restoreBackup(filename) {
  const filepath = path.join(BACKUP_DIR, filename);

  if (!fs.existsSync(filepath)) {
    return { success: false, error: 'Fichier de backup non trouvé' };
  }

  try {
    const backup = JSON.parse(fs.readFileSync(filepath, 'utf-8'));
    let restored = 0;

    for (const [collectionName, documents] of Object.entries(backup.collections)) {
      if (!Array.isArray(documents) || documents.length === 0) continue;

      const collection = mongoose.connection.collection(collectionName);

      // Vider la collection existante
      await collection.deleteMany({});

      // Insérer les documents du backup
      if (documents.length > 0) {
        await collection.insertMany(documents);
        restored += documents.length;
      }
    }

    console.log(`✅ Backup restauré: ${filename} (${restored} documents)`);

    return { success: true, restored };
  } catch (error) {
    console.error('❌ Erreur lors de la restauration:', error);
    return { success: false, error: error.message };
  }
}

// Exécuter le backup si appelé directement
if (process.argv[1] === __filename) {
  import('dotenv').then(() => {
    import('../utils/database.js').then(async ({ default: connectDB }) => {
      await connectDB(process.env.MONGODB_URI);
      await createBackup();
      process.exit(0);
    });
  });
}

export default {
  createBackup,
  cleanOldBackups,
  listBackups,
  restoreBackup
};
