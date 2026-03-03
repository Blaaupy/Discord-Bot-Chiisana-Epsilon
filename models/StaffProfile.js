// ✅ Version finale correcte
const staffProfileSchema = new mongoose.Schema({
  userId: { 
    type: String, 
    required: true, 
    unique: true,
    index: true
  },

  userName: { 
    type: String, 
    required: true 
  },

  paypalEmail: { 
    type: String, 
    default: null 
  },

  guilds: [guildMembershipSchema],

}, { timestamps: true })  // ← gère createdAt + updatedAt tout seul

// Plus de pre('save') ici → supprimé ✅

staffProfileSchema.methods.getGuild = function(guildId) {
  return this.guilds.find(g => g.guildId === guildId) ?? null
}

staffProfileSchema.methods.ensureGuild = function(guildId) {
  let guild = this.getGuild(guildId)
  if (!guild) {
    this.guilds.push({ guildId })
    guild = this.guilds[this.guilds.length - 1]
  }
  return guild
}

staffProfileSchema.index({ 'guilds.guildId': 1 })

export default mongoose.model('StaffProfile', staffProfileSchema)
