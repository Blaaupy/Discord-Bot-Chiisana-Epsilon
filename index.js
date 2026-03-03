import 'dotenv/config'
import { validateEnv } from './config/env.js'

// Fail fast — must run before anything else
validateEnv()

import { Client, GatewayIntentBits, Collection } from 'discord.js'
import fs from 'fs'
import path from 'path'
import connectDB from './utils/database.js'

// Initialize Discord client
const client = new Client({
  intents: [GatewayIntentBits.Guilds]
})

// Connect to MongoDB
await connectDB(process.env.MONGODB_URI)

// ===== COMMAND LOADER =====
client.commands = new Collection()
const commandsPath = path.join(process.cwd(), 'commands')
const commandFiles = fs.readdirSync(commandsPath).filter(file => file.endsWith('.js'))

for (const file of commandFiles) {
  const filePath = path.join(commandsPath, file)
  const command = await import(`file://${filePath}`)

  if ('data' in command && 'execute' in command) {
    client.commands.set(command.data.name, command)
    console.log(`✅ Commande chargée : /${command.data.name}`)
  } else {
    console.warn(`⚠️ Commande ignorée (structure invalide) : ${file}`)
  }
}

// ===== INTERACTION HANDLER =====
client.on('interactionCreate', async interaction => {
  try {
    if (interaction.isChatInputCommand()) {
      const command = client.commands.get(interaction.commandName)
      if (!command) return
      await command.execute(interaction)
    }

    // Buttons & SelectMenus — to be wired when handlers are rebuilt
    // if (interaction.isButton()) { ... }
    // if (interaction.isStringSelectMenu()) { ... }

  } catch (error) {
    console.error('❌ Erreur interaction :', error)
    if (!interaction.replied && !interaction.deferred) {
      await interaction.reply({
        content: '❌ Une erreur est survenue.',
        flags: 64
      })
    }
  }
})

// ===== READY =====
client.once('clientReady', () => {
  console.log(`🤖 Connecté en tant que ${client.user.tag}`)
  console.log(`📊 ${client.commands.size} commandes chargées`)
  console.log(`🏠 Serveur(s) : ${client.guilds.cache.size}`)
})

// ===== GLOBAL ERROR HANDLING =====
process.on('unhandledRejection', error => {
  console.error('❌ Unhandled Rejection:', error)
})

process.on('uncaughtException', error => {
  console.error('❌ Uncaught Exception:', error)
})

// Login to Discord
client.login(process.env.TOKEN)
