import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  target: mongoose.Schema.Types.ObjectId,
  actor: { type: mongoose.Schema.Types.ObjectId, required: true },
  action: { type: String, enum: ['setup', 'access', 'activity', 'overview', 'users', 'details', 'suspend', 'reactivate', 'revoke', 'promote', 'demote', 'delete', 'decline', 'request', 'withdraw', 'recipe-create', 'recipe-update', 'recipe-delete', 'ingredient-create', 'ingredient-update', 'nutrition-create', 'nutrition-update', 'review-hide', 'review-restore', 'review-dismiss', 'review-delete', 'feedback'], required: true },
  outcome: { type: String, enum: ['allowed', 'denied', 'limited', 'pending', 'failed'], required: true },
  at: { type: Date, default: Date.now },
}, { versionKey: false });
schema.index({ at: -1, _id: -1 });

export const AdminEvent = mongoose.models.AdminEvent || mongoose.model('AdminEvent', schema);

export function auditAdmin(actor, action, outcome, target) {
  return AdminEvent.create({ actor, action, outcome, target });
}
