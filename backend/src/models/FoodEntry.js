import mongoose from 'mongoose';
import { nutrients } from '../services/nutrition/calculator.js';

import { mealTypes } from '../constants/mealTypes.js';

const schema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
  date: { type: String, required: true },
  meal: { type: String, enum: mealTypes, required: true },
  servings: { type: Number, min: 0.01, max: 50, required: true },
  name: { type: String, required: true, maxlength: 120 },
  cookingSessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'CookingSession', immutable: true },
  recipeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Recipe', default: null },
  aiEstimate: Boolean,
  includeOptional: Boolean,
  perServing: Object.fromEntries(nutrients.map(key => [key, { type: Number, min: 0, default: null }])),
}, { timestamps: true, versionKey: false });
schema.index({ cookingSessionId: 1 }, { unique: true, sparse: true });
schema.index({ userId: 1, date: 1, createdAt: 1 });
export const FoodEntry = mongoose.models.FoodEntry || mongoose.model('FoodEntry', schema);
