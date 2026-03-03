import mongoose from 'mongoose'

let isConnected = false

// Register listeners once at module load — avoids duplicate handlers
mongoose.connection.on('error', (err) => {
  console.error('❌ Erreur MongoDB:', err)
  isConnected = false
})

mongoose.connection.on('disconnected', () => {
  console.log('⚠️ MongoDB déconnecté')
  isConnected = false
})

mongoose.connection.on('reconnected', () => {
  console.log('🔄 MongoDB reconnecté')
  isConnected = true
})

// Graceful shutdown on SIGINT (Ctrl+C)
process.on('SIGINT', async () => {
  if (mongoose.connection.readyState) {
    await mongoose.connection.close()
    console.log('📥 Connexion MongoDB fermée')
  }
  process.exit(0)
})

async function connectDB(uri) {
  // Reuse existing connection if already established
  if (isConnected) {
    console.log('📊 Utilisation de la connexion MongoDB existante')
    return
  }

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
      maxPoolSize: 10,
      minPoolSize: 2
    })

    isConnected = true
    console.log('✅ Connexion à MongoDB réussie !')

  } catch (error) {
    // Bubble up to index.js — let it handle the crash
    console.error('❌ Connexion à MongoDB échouée :', error.message)
    throw error
  }
}

export default connectDB
