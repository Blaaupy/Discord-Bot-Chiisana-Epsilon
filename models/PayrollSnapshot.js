import mongoose from 'mongoose'
import { ROLES } from '../constants/roles.js'

// Détail par rôle dans le snapshot
const roleBreakdownSchema = new mongoose.Schema({
  role:     { type: String, enum: ROLES },
  chapters: { type: Number, default: 0 },
  earnings: { type: Number, default: 0 }
}, { _id: false })

// Ligne de paie pour UN membre
const payrollLineSchema = new mongoose.Schema({
  userId:      { type: String, required: true },
  userName:    { type: String, required: true }, // snapshot au moment de la génération
  paypalEmail: { type: String, default: null  },

  breakdown: [roleBreakdownSchema],   // détail par rôle

  totalChapters: { type: Number, default: 0 },
  totalEarnings: { type: Number, default: 0 },

  isPaid:  { type: Boolean, default: false },
  paidAt:  { type: Date,    default: null  },
  paidBy:  { type: String,  default: null  }   // userId Discord de l'admin
}, { _id: false })

// Le snapshot mensuel du serveur
const payrollSnapshotSchema = new mongoose.Schema({
  guildId: {
    type: String,
    required: true,
    index: true
  },

  billingMonth: {
    type: String,
    required: true,
    match: /^\d{4}-\d{2}$/
  },

  lines: [payrollLineSchema],

  totalPayout: { type: Number, default: 0 },

  status: {
    type: String,
    enum: ['DRAFT', 'LOCKED', 'PAID'],
    default: 'DRAFT'
  },

  // Qui a verrouillé / clôturé la paie
  lockedBy: { type: String, default: null },
  lockedAt: { type: Date,   default: null },
}, { timestamps: true })

// Un seul snapshot par mois par serveur
payrollSnapshotSchema.index(
  { guildId: 1, billingMonth: 1 },
  { unique: true }
)

payrollSnapshotSchema.pre('save', function(next) {
  if (this.isModified('status') && this.status === 'LOCKED') {
    this.lockedAt = new Date()
  }
  this.totalPayout = this.lines.reduce((sum, line) => sum + line.totalEarnings, 0)
  next()
})

export default mongoose.model('PayrollSnapshot', payrollSnapshotSchema)
