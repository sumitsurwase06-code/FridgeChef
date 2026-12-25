import mongoose from 'mongoose';
import { mealTypes } from '../constants/mealTypes.js';

const snapshot = new mongoose.Schema({
  recipeId: { type: mongoose.Schema.Types.ObjectId, required: true },
  title: String,
  date: { type: String, required: true },
  meal: { type: String, enum: mealTypes, required: true },
  servings: { type: Number, required: true },
}, { _id: false });

const schema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true },
  entryId: { type: mongoose.Schema.Types.ObjectId, required: true },
  action: { type: String, required: true, enum: ['scheduled', 'generated', 'edited', 'moved', 'replaced', 'removed'] },
  before: snapshot,
  after: snapshot,
  createdAt: { type: Date, default: Date.now },
}, { versionKey: false });
schema.index({ userId: 1, createdAt: -1, _id: -1 });
export const MealPlanEvent = mongoose.models.MealPlanEvent || mongoose.model('MealPlanEvent', schema);
