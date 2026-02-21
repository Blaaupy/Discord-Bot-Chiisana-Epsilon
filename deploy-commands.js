import { REST, Routes } from 'discord.js';
import fs from 'fs';
import path from 'path';
import 'dotenv/config';

const commands = [];
const commandsPath = path.join(process.cwd(), 'commands');
const commandFiles = fs.readdirSync(commandsPath).filter(file => file.endsWith('.js'));

// Charger toutes les commandes
for (const file of commandFiles) {
  const filePath = path.join(commandsPath, file);
  const command = await import(`file://${filePath}`);
  if ('data' in command) {
    commands.push(command.data.toJSON());
    console.log(`📝 Commande préparée: /${command.data.name}`);
  }
}

// Construire l'instance REST
const rest = new REST({ version: '10' }).setToken(process.env.TOKEN);

// Déployer les commandes
(async () => {
  try {
    console.log(`\n🔄 Déploiement de ${commands.length} commandes...`);

    // Déployer globalement (pour tous les serveurs)
    const data = await rest.put(
      Routes.applicationCommands(process.env.CLIENT_ID),
      { body: commands }
    );

    console.log(`\n✅ ${data.length} commandes déployées avec succès !`);

    // Afficher la liste des commandes
    console.log('\n📋 Commandes déployées:');
    data.forEach(cmd => console.log(`   /${cmd.name} - ${cmd.description}`));

  } catch (error) {
    console.error('❌ Erreur lors du déploiement:', error);

    // Afficher plus de détails sur l'erreur
    if (error.rawError) {
      console.error('Détails:', JSON.stringify(error.rawError, null, 2));
    }
  }
})();
