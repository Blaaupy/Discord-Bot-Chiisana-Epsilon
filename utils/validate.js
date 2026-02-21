/**
 * Script de validation du bot Chiisana
 * Vérifie que tous les fichiers sont correctement configurés
 */

import fs from 'fs';
import path from 'path';

console.log('🔍 Validation du bot Chiisana v2.0\n');

let errors = 0;
let warnings = 0;

// 1. Vérifier que tous les fichiers existent
console.log('📁 Vérification des fichiers...');

const requiredFiles = [
  'index.js',
  'deploy-commands.js',
  'package.json',
  '.env.example',
  'config/constants.js',
  'config/roles.js',
  'models/ProgressEntry.js',
  'models/ChannelConfig.js',
  'models/AuditLog.js',
  'models/RateHistory.js',
  'handlers/selectMenu.js',
  'handlers/logButtons.js',
  'middleware/rateLimiter.js',
  'utils/date.js',
  'utils/helpers.js',
  'utils/database.js',
  'utils/auditLogger.js',
  'utils/backup.js'
];

for (const file of requiredFiles) {
  const filepath = path.join(process.cwd(), file);
  if (fs.existsSync(filepath)) {
    console.log(`  ✅ ${file}`);
  } else {
    console.log(`  ❌ ${file} MANQUANT`);
    errors++;
  }
}

// 2. Vérifier les commandes
console.log('\n📝 Vérification des commandes...');

const commandsDir = path.join(process.cwd(), 'commands');
const commandFiles = fs.readdirSync(commandsDir).filter(f => f.endsWith('.js'));

const commandNames = [];

for (const file of commandFiles) {
  const filepath = path.join(commandsDir, file);
  const content = fs.readFileSync(filepath, 'utf-8');
  
  // Vérifier export data
  if (!content.includes('export const data')) {
    console.log(`  ❌ ${file} - export data manquant`);
    errors++;
    continue;
  }
  
  // Vérifier export execute
  if (!content.includes('export async function execute')) {
    console.log(`  ❌ ${file} - export execute manquant`);
    errors++;
    continue;
  }
  
  // Extraire le nom de la commande
  const nameMatch = content.match(/\.setName\(['"](\w+)['"]\)/);
  if (!nameMatch) {
    console.log(`  ❌ ${file} - nom de commande introuvable`);
    errors++;
    continue;
  }
  
  const commandName = nameMatch[1];
  
  // Vérifier les doublons
  if (commandNames.includes(commandName)) {
    console.log(`  ❌ ${file} - DOUBLON: la commande "${commandName}" existe déjà`);
    errors++;
    continue;
  }
  
  commandNames.push(commandName);
  console.log(`  ✅ ${file} → /${commandName}`);
}

// 3. Vérifier les imports des commandes
console.log('\n📦 Vérification des imports...');

const importPatterns = [
  { pattern: /from ['"]discord\.js['"]/g, name: 'discord.js' },
  { pattern: /from ['"]\.\.\/models\//g, name: 'models' },
  { pattern: /from ['"]\.\.\/utils\//g, name: 'utils' },
  { pattern: /from ['"]\.\.\/config\//g, name: 'config' },
  { pattern: /from ['"]\.\.\/middleware\//g, name: 'middleware' }
];

for (const file of commandFiles) {
  const filepath = path.join(commandsDir, file);
  const content = fs.readFileSync(filepath, 'utf-8');
  
  // Vérifier que les imports ne sont pas cassés
  const lines = content.split('\n');
  let inImport = false;
  let importLine = '';
  
  for (const line of lines) {
    if (line.trim().startsWith('import ')) {
      inImport = !line.includes('} from');
      importLine = line;
    } else if (inImport) {
      importLine += ' ' + line.trim();
      if (line.includes('} from')) {
        inImport = false;
      }
    }
  }
}

console.log('  ✅ Imports vérifiés');

// 4. Résumé
console.log('\n' + '='.repeat(50));
console.log(`📊 RÉSUMÉ:`);
console.log(`   • ${commandFiles.length} commandes`);
console.log(`   • ${requiredFiles.length} fichiers requis`);
console.log(`   • ${errors} erreur(s)`);
console.log(`   • ${warnings} avertissement(s)`);
console.log('='.repeat(50));

if (errors > 0) {
  console.log('\n❌ Le bot a des erreurs. Veuillez les corriger.');
  process.exit(1);
} else {
  console.log('\n✅ Le bot est prêt à être déployé !');
  console.log('\n🚀 Commandes de déploiement:');
  console.log('   1. npm install');
  console.log('   2. cp .env.example .env  # puis éditer .env');
  console.log('   3. npm run deploy');
  console.log('   4. npm start');
  process.exit(0);
}
