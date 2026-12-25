import mongoose from 'mongoose';
import { mealTypes } from '../constants/mealTypes.js';
import { RECIPE_LIMITS } from '../constants/recipeConstants.js';

const schema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
  recipeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Recipe', required: true },
  date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  meal: { type: String, enum: mealTypes, required: true },
  servings: { type: Number, min: 1, max: RECIPE_LIMITS.servings, required: true, validate: Number.isInteger },
}, { timestamps: true, versionKey: false });

schema.index({ userId: 1, date: 1, meal: 1, recipeId: 1 }, { unique: true });
export const PlannedMeal = mongoose.models.PlannedMeal || mongoose.model('PlannedMeal', schema);
