import mongoose from 'mongoose';

const auditLogSchema = new mongoose.Schema({
  action: {
    type: String,
    enum: ['setup', 'update_setup', 'update', 'delete', 'admin_delete', 'clear', 'rate_change', 'backup', 'assign'],
    required: true
  },
  
  userId: {
    type: String,
    required: true
  },
  
  userName: {
    type: String,
    default: 'Inconnu'
  },
  
  guildId: {
    type: String,
    required: true
  },
  
  channelId: {
    type: String,
    default: null
  },
  
  details: {
    type: Object,
    default: {}
  },
  
  targetId: { type: String },
  oldValue: { type: mongoose.Schema.Types.Mixed },
  newValue: { type: mongoose.Schema.Types.Mixed },
  
  timestamp: {
    type: Date,
    default: Date.now
  }
});

// Index pour les requêtes fréquentes
auditLogSchema.index({ userId: 1, timestamp: -1 });
auditLogSchema.index({ guildId: 1, timestamp: -1 });
auditLogSchema.index({ action: 1, timestamp: -1 });
auditLogSchema.index({ channelId: 1, timestamp: -1 });

// TTL index - Supprime les logs après 90 jours
auditLogSchema.index({ timestamp: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 });

// Méthode statique pour logger facilement
auditLogSchema.statics.log = async function(data) {
  try {
    return await this.create(data);
  } catch (error) {
    console.error('[AuditLog] Erreur lors de l\'enregistrement:', error);
    return null;
  }
};

const AuditLog = mongoose.model('AuditLog', auditLogSchema);

export default AuditLog;