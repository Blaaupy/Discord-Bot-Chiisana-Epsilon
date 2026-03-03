import mongoose from 'mongoose'
import { createSlug } from '../utils/helpers.js'

const seriesSchema = new mongoose.Schema({
  guildId: {
    type: String,
    required: true,
    index: true
  },

  discordRoleIds: {
    type: [String],   // IDs des rôles Discord qui donnent accès à la série
    default: []
  },

  name: {
    type: String,
    required: true,
    trim: true
  },

  // Slug généré depuis le nom : "One Piece" → "one-piece"
  // Permet des recherches propres sans casse
  slug: {
    type: String,
    required: true,
    lowercase: true,
    trim: true
  },

  isActive: {
    type: Boolean,
    default: true
  },

  createdBy: {
    type: String,   // userId Discord
    required: true
  }
  
}, { timestamps: true })

// Un nom de série unique PAR serveur (pas globalement)
seriesSchema.index({ guildId: 1, slug: 1 }, { unique: true })

seriesSchema.pre('save', function(next) {
  this.slug = createSlug(this.name)
  next()
})

export default mongoose.model('Series', seriesSchema)
