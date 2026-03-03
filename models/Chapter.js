import mongoose from 'mongoose'

const chapterSchema = new mongoose.Schema({
  guildId: {
    type: String,
    required: true,
    index: true
  },

  seriesId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Series',
    required: true,
    index: true
  },

  number: {
    type: Number,
    required: true
  },

  // Titre optionnel : "La bataille de Marineford"
  title: {
    type: String,
    default: null,
    trim: true
  },

  status: {
    type: String,
    enum: ['PENDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'],
    default: 'PENDING'
  },

  createdBy: {
    type: String,   // userId Discord
    required: true
  },

  completedAt: { type: Date, default: null },
}, { timestamps: true })

// Un numéro de chapitre unique PAR série
chapterSchema.index({ seriesId: 1, number: 1 }, { unique: true })

chapterSchema.pre('save', function(next) {
  // Si le statut passe à COMPLETED, on enregistre la date
  if (this.isModified('status') && this.status === 'COMPLETED') {
    this.completedAt = new Date()
  }

  next()
})

export default mongoose.model('Chapter', chapterSchema)
