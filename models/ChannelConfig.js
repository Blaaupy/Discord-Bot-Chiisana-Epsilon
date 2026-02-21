// models/ChannelConfig.js
import mongoose from 'mongoose';

const channelConfigSchema = new mongoose.Schema({
  // Identifiant unique pour la série
  slug: { type: String, required: true, unique: true },
  
  // Liste des salons sur différents serveurs
  channels: [{
    channelId: { type: String, required: true },
    guildId: { type: String, required: true },
    guildName: { type: String },
    addedAt: { type: Date, default: Date.now }
  }],
  
  // Configuration commune
  name: { type: String, required: true },
  minChapter: { type: Number, required: true, default: 0 },
  
  // Métadonnées
  createdBy: { type: String },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

// Index pour retrouver une série par channelId
channelConfigSchema.index({ 'channels.channelId': 1 });

// Middleware pour mettre à jour updatedAt
channelConfigSchema.pre('save', function() {
  this.updatedAt = new Date();
});

// Méthode pour trouver par channelId
channelConfigSchema.statics.findByChannelId = function(channelId) {
  return this.findOne({ 'channels.channelId': channelId });
};

// Méthode pour trouver par slug
channelConfigSchema.statics.findBySlug = function(slug) {
  return this.findOne({ slug: slug.toLowerCase() });
};

export default mongoose.model('ChannelConfig', channelConfigSchema);