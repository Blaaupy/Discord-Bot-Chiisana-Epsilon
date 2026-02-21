import mongoose from 'mongoose';

const assignmentSchema = new mongoose.Schema({
  channelId: { type: String, required: true },
  roleName: { 
    type: String, 
    enum: ['RAWS', 'TRAD', 'CLEAN', 'EDIT', 'Q-CHECK', 'Q-EDIT'], 
    required: true 
  },
  userId: { type: String, required: true },
  userName: { type: String, required: true },
  assignedBy: { type: String, required: true },
  assignedAt: { type: Date, default: Date.now }
});

// Index unique : un seul utilisateur par rôle par série
assignmentSchema.index(
  { channelId: 1, roleName: 1 }, 
  { unique: true }
);

export default mongoose.model('Assignment', assignmentSchema);
