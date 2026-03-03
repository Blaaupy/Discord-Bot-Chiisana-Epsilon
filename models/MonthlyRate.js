// ✅ MonthlyRate.js final
import mongoose from 'mongoose'
import { ROLES } from '../constants/roles.js'

const defaultRates = {
  RAWS  : 0.00,
  TRAD  : 0.40,
  CLEAN : 0.20,
  EDIT  : 0.40,
  QCHECK: 0.20,
  QEDIT : 0.20
}

const ratesSchema = new mongoose.Schema(
  Object.fromEntries(
    ROLES.map(role => [role, { type: Number, default: defaultRates[role] }])
  )
)

const monthlyRateSchema = new mongoose.Schema({
  guildId: { type: String, required: true, unique: true, index: true },
  rates: { type: ratesSchema, default: () => ({}) },
  updatedBy: { type: String, default: null }
}, { timestamps: true })

monthlyRateSchema.pre('save', function(next) {
  this.lastUpdated = new Date()
  next()
})

monthlyRateSchema.statics.getOrCreate = async function(guildId) {
  let config = await this.findOne({ guildId })
  if (!config) {
    config = await this.create({ guildId })
  }
  return config
}

export default mongoose.model('MonthlyRate', monthlyRateSchema)