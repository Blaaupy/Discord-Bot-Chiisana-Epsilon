import mongoose from 'mongoose';

const globalRatesSchema = new mongoose.Schema({
  key: { type: String, default: 'global', unique: true },
  rates: {
    'RAWS': { type: Number, default: 0.00 },
    'TRAD': { type: Number, default: 0.40 },
    'CLEAN': { type: Number, default: 0.20 },
    'EDIT': { type: Number, default: 0.40 },
    'Q-CHECK': { type: Number, default: 0.20 },
    'Q-EDIT': { type: Number, default: 0.20 }
  },
  lastUpdated: { type: Date, default: Date.now },
  updatedBy: { type: String }
});

export default mongoose.model('GlobalRates', globalRatesSchema);
