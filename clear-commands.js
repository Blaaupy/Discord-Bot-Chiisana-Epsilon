import { REST, Routes } from 'discord.js';
import 'dotenv/config';

const rest = new REST({ version: '10' }).setToken(process.env.TOKEN);

async function clearCommands() {
  try {
    console.log('🗑️ Suppression de toutes les commandes globales...');

    await rest.put(
      Routes.applicationCommands(process.env.CLIENT_ID),
      { body: [] }
    );

    console.log('✅ Toutes les commandes ont été supprimées !');
  } catch (error) {
    console.error('❌ Erreur :', error);
  }
}

clearCommands();
