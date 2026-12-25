import mongoose from 'mongoose';
import { Recipe } from './Recipe.js';
import { RECIPE_LIMITS } from '../constants/recipeConstants.js';

const schema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true, immutable: true, ref: 'User' },
  recipeId: { type: mongoose.Schema.Types.ObjectId, required() { return !this.ai; }, immutable: true, ref: 'Recipe' },
  ai: {
    type: new mongoose.Schema({
      ingredients: [new mongoose.Schema({ name: String, amount: String }, { _id: false })],
      notes: String,
      estimate: mongoose.Schema.Types.Mixed,
    }, { _id: false }),
    immutable: true,
  },
  imageKey: String,
  title: { type: String, required: true },
  servings: { type: Number, required: true, min: 1, max: RECIPE_LIMITS.servings },
  baseServings: { type: Number, required: true, min: 1 },
  ingredients: [Recipe.schema.path('ingredients').schema],
  steps: [String],
  allergens: [String],
  step: { type: Number, default: 1, min: 1 },
  status: { type: String, enum: ['active', 'paused', 'completed', 'cancelled'], default: 'active' },
  timers: [{
    label: { type: String, required: true, maxlength: 48 },
    seconds: { type: Number, required: true, min: 1, max: 86400 },
    deadline: Date,
    pausedRemaining: Number,
  }],
  pausedAt: Date,
  pausedMs: { type: Number, default: 0 },
  endedAt: Date,
  consumption: {
    type: new mongoose.Schema({
      revision: String,
      done: Boolean,
      batches: [{
        _id: mongoose.Schema.Types.ObjectId, name: String, unit: String, location: String,
        before: Number, after: Number, version: Number, applied: Boolean,
      }],
    }, { _id: false }),
  },
  historyPending: Boolean,
  historyHidden: Boolean,
}, { timestamps: true, optimisticConcurrency: true });

schema.index({ userId: 1 }, { unique: true, partialFilterExpression: { endedAt: null } });
schema.index({ userId: 1, endedAt: -1, _id: -1 }, {
  partialFilterExpression: { status: 'completed', ai: { $exists: true } },
});
export const CookingSession = mongoose.models.CookingSession || mongoose.model('CookingSession', schema);
