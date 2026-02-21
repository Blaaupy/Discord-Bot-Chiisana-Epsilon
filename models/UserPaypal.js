import mongoose from 'mongoose';

const userPaypalSchema = new mongoose.Schema({
  userId: { type: String, required: true, unique: true },
  userName: { type: String },
  paypal: { type: String, required: true },
  lastUpdated: { type: Date, default: Date.now }
});

export default mongoose.model('UserPaypal', userPaypalSchema);
