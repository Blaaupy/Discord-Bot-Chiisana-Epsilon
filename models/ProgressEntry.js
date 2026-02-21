// models/ProgressEntry.js
import mongoose from 'mongoose';

const progressEntrySchema = new mongoose.Schema({
  userId: { type: String, required: true },
  userName: { type: String, required: true, default: 'Inconnu' },
  
  // Lien vers la série (via slug unique)
  seriesSlug: { type: String, required: true, index: true },
  
  roleName: { 
    type: String, 
    enum: ['RAWS', 'TRAD', 'CLEAN', 'EDIT', 'Q-CHECK', 'Q-EDIT'], 
    required: true 
  },

  chapterNumber: { type: Number, required: true },
  timestamp: { type: Date, default: Date.now },
  rateApplied: { type: Number, required: true, default: 0 }
});

// Index unique : un seul utilisateur par rôle/chapitre/série
progressEntrySchema.index({ seriesSlug: 1, roleName: 1, chapterNumber: 1 }, { unique: true });

// Index pour les requêtes par utilisateur et date
progressEntrySchema.index({ userId: 1, timestamp: -1 });

export default mongoose.model('ProgressEntry', progressEntrySchema);