import mongoose from 'mongoose';
import { INGREDIENT_CATEGORIES } from '../constants/ingredientCategories.js';

const grams = { type: Number, required: true, min: 0, max: 100 };
const schema = new mongoose.Schema({
  name: { type: String, required: true },
  normalizedName: { type: String, required: true, unique: true },
  category: { type: String, enum: INGREDIENT_CATEGORIES, required: true },
  revision: { type: Number, default: 0 },
  weights: { piece: Number, cup: Number },
  per100g: {
    caloriesKcal: { type: Number, required: true, min: 0, max: 1000 },
    proteinG: grams,
    carbsG: grams,
    fatG: grams,
    fiberG: { ...grams, required: false, default: null },
    sodiumMg: { type: Number, min: 0, max: 100000, default: null },
  },
  source: {
    food: { type: String, required: true },
    url: { type: String, required: true, match: /^https:\/\// },
    fdcId: { type: Number, min: 1, default: null },
    match: { type: String, enum: ['reference', 'proxy', 'product'], required: true },
  },
}, { versionKey: false });

export const IngredientNutrition = mongoose.models.IngredientNutrition ||
  mongoose.model('IngredientNutrition', schema);
