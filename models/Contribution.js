import mongoose from 'mongoose'
import { ROLES } from '../constants/roles.js'
import { toBillingMonth } from '../utils/helpers.js'

const contributionSchema = new mongoose.Schema({
  guildId: {
    type: String,
    required: true,
    index: true
  },

  chapterId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Chapter',
    required: true,
    index: true
  },

  userId: {
    type: String,   // userId Discord
    required: true,
    index: true
  },

  role: {
    type: String,
    enum: ROLES,
    required: true
  },

  // Taux appliqué AU MOMENT de la contribution
  // Important : le taux peut changer après, on fige la valeur ici
  rateApplied: {
    type: Number,
    required: true
  },

  // Calculé : rateApplied * 1 chapitre
  // Stocké pour éviter de recalculer à chaque fois
  earnings: {
    type: Number,
    required: true
  },

  // Mois de facturation : "2024-03"
  // Permet de grouper par mois sans recalculer
  billingMonth: {
    type: String,
    required: true,
    match: /^\d{4}-\d{2}$/   // format YYYY-MM
  },

  isPaid: {
    type: Boolean,
    default: false,
    index: true
  },

  createdBy: {
    type: String,   // userId Discord de l'admin qui a saisi
    required: true
  },
}, { timestamps: true })

// Un membre ne peut avoir qu'UN rôle par chapitre
contributionSchema.index(
  { chapterId: 1, userId: 1, role: 1 },
  { unique: true }
)

contributionSchema.pre('save', function(next) {
  if (!this.billingMonth) {
    this.billingMonth = toBillingMonth(new Date())
  }
  next()
})

export default mongoose.model('Contribution', contributionSchema)
