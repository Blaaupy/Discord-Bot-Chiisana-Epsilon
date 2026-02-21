import { Client, GatewayIntentBits, Collection, EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import 'dotenv/config';
import connectDB from './utils/database.js';
import fs from 'fs';
import path from 'path';
import handleLogButton from './handlers/logButtons.js';
import handleSelectMenu from './handlers/selectMenu.js';
import { createBackup } from './utils/backup.js';
import { BACKUP_INTERVAL_HOURS, BOT_COLOR } from './config/constants.js';
import ProgressEntry from './models/ProgressEntry.js';
import { getMonthRange, formatMonthLabel } from './utils/date.js';

// Création du client Discord
const client = new Client({
  intents: [GatewayIntentBits.Guilds],
});

// Connexion à MongoDB
connectDB(process.env.MONGODB_URI);

// ===== CHARGEMENT DES COMMANDES =====
client.commands = new Collection();
const commandsPath = path.join(process.cwd(), 'commands');
const commandFiles = fs.readdirSync(commandsPath).filter(file => file.endsWith('.js'));

for (const file of commandFiles) {
  const filePath = path.join(commandsPath, file);
  const command = await import(`file://${filePath}`);
  if ('data' in command && 'execute' in command) {
    client.commands.set(command.data.name, command);
    console.log(`✅ Commande chargée: /${command.data.name}`);
  } else {
    console.log(`[WARN] La commande ${file} est invalide.`);
  }
}

// ===== GESTION DES INTERACTIONS =====
client.on('interactionCreate', async interaction => {
  try {
    // --- Slash commands ---
    if (interaction.isChatInputCommand()) {
      const command = client.commands.get(interaction.commandName);
      if (!command) return;

      await command.execute(interaction);
    }

    // --- Buttons ---
    if (interaction.isButton()) {
      await handleLogButton(interaction);

      // Handler pour le bouton retour au bilan
      if (interaction.customId.startsWith('user_back')) {
        await handleUserBack(interaction);
      }
    }

    // --- Select Menus ---
    if (interaction.isStringSelectMenu()) {
      await handleSelectMenu(interaction);
    }

  } catch (error) {
    console.error('Erreur interaction :', error);
    if (!interaction.replied) {
      await interaction.reply({ content: '❌ Une erreur est survenue.', flags: 64 });
    }
  }
});

/**
 * Handler pour le bouton retour au bilan
 */
async function handleUserBack(interaction) {
  const [, userId, yearStr, monthStr] = interaction.customId.split('|');
  const year = parseInt(yearStr);
  const month = parseInt(monthStr);

  const user = await interaction.client.users.fetch(userId);
  const { start, end } = getMonthRange(year, month);

  const stats = await ProgressEntry.aggregate([
    {
      $match: {
        userId,
        timestamp: { $gte: start, $lt: end }
      }
    },
    {
      $group: {
        _id: "$roleName",
        chapters: { $sum: 1 },
        totalPay: { $sum: "$rateApplied" }
      }
    }
  ]);

  const embed = new EmbedBuilder()
    .setTitle(`📊 Bilan de ${user.username}`)
    .setDescription(`**${formatMonthLabel(year, month)}**`)
    .setColor(BOT_COLOR)
    .setFooter({ text: 'Chiisana Bot' })
    .setTimestamp();

  if (!stats.length) {
    embed.addFields({
      name: '📭 Aucun travail',
      value: 'Aucun travail enregistré pour ce mois.'
    });
  } else {
    let description = '';
    let totalGlobal = 0;

    for (const stat of stats) {
      description += `**${stat._id}** → ${stat.chapters} chap. (**${stat.totalPay.toFixed(2)}€**)\n`;
      totalGlobal += stat.totalPay;
    }

    description += `\n💰 **Total : ${totalGlobal.toFixed(2)}€**`;
    embed.setDescription(`**${formatMonthLabel(year, month)}**\n\n${description}`);
  }

  const dates = await ProgressEntry.find({ userId }).select('timestamp').sort({ timestamp: -1 });
  const uniqueMonths = new Set();
  for (const entry of dates) {
    const d = new Date(entry.timestamp);
    uniqueMonths.add(`${d.getUTCFullYear()}-${d.getUTCMonth()}`);
  }

  const options = [...uniqueMonths].map(key => {
    const [y, m] = key.split('-').map(Number);
    return {
      label: formatMonthLabel(y, m),
      value: key,
      default: y === year && m === month
    };
  });

  const selectRow = new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId(`userstatus_month|${userId}`)
      .setPlaceholder('📅 Choisir un mois')
      .addOptions(options)
  );

  const logsButton = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`user_logs|${userId}|${year}|${month}|0`)
      .setLabel('📋 Voir les chapitres')
      .setStyle(ButtonStyle.Primary)
  );

  await interaction.update({
    embeds: [embed],
    components: [selectRow, logsButton]
  });
}

// ===== BACKUP AUTOMATIQUE =====
setInterval(async () => {
  console.log('🔄 Exécution du backup automatique...');
  await createBackup();
}, BACKUP_INTERVAL_HOURS * 60 * 60 * 1000);

setTimeout(async () => {
  console.log('🔄 Backup initial...');
  await createBackup();
}, 30 * 1000);

// --- READY ---
client.once('clientReady', () => {
  console.log(`🤖 Connecté en tant que ${client.user.tag}`);
  console.log(`📊 ${client.commands.size} commandes chargées`);
  console.log(`🏠 Serveur(s): ${client.guilds.cache.size}`);
});

// --- Gestion des erreurs ---
process.on('unhandledRejection', error => {
  console.error('❌ Unhandled Rejection:', error);
});

process.on('uncaughtException', error => {
  console.error('❌ Uncaught Exception:', error);
});

// Login Discord
client.login(process.env.TOKEN);
