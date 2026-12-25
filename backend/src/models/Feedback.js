import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true },
  scenario: { type: String, required: true },
  outcome: String,
  device: String,
  browser: String,
  notes: String,
  priority: Number,
  status: String,
  response: String,
  retestNotes: String,
  revision: { type: Number, default: 0 },
}, { timestamps: true, versionKey: false });

schema.index({ userId: 1, scenario: 1 }, { unique: true });
schema.index({ status: 1, priority: 1, updatedAt: -1 });
export const Feedback = mongoose.models.Feedback || mongoose.model('Feedback', schema);
