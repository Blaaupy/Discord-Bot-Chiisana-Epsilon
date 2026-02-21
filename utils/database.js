import mongoose from 'mongoose';

let isConnected = false;

async function connectDB(uri) {
  if (isConnected) {
    console.log('📊 Utilisation de la connexion MongoDB existante');
    return;
  }

  try {
    const conn = await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
      maxPoolSize: 10,
      minPoolSize: 2
    });

    isConnected = true;
    console.log('✅ Connexion à MongoDB réussie !');

    // Gérer les événements de connexion
    mongoose.connection.on('error', (err) => {
      console.error('❌ Erreur MongoDB:', err);
    });

    mongoose.connection.on('disconnected', () => {
      console.log('⚠️ MongoDB déconnecté');
      isConnected = false;
    });

    mongoose.connection.on('reconnected', () => {
      console.log('🔄 MongoDB reconnecté');
      isConnected = true;
    });

    return conn;
  } catch (error) {
    console.error('❌ Connexion à MongoDB échouée :', error.message);
    throw error;
  }
}

// Graceful shutdown
process.on('SIGINT', async () => {
  if (mongoose.connection.readyState) {
    await mongoose.connection.close();
    console.log('📥 Connexion MongoDB fermée');
  }
  process.exit(0);
});

export default connectDB;
