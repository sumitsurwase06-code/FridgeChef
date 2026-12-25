import { Buffer } from 'node:buffer';
import mongoose from 'mongoose';
import { INGREDIENT_CATEGORIES, INGREDIENT_UNITS } from '../constants/ingredientCategories.js';
import { RECIPE_LIMITS as limits, RECIPE_STATUSES, SLUG_PATTERN, slugFromTitle } from '../constants/recipeConstants.js';
import { normalizeIngredientName } from '../services/scan/ingredientNormalizationService.js';
import { CUISINE_OPTIONS, COOKING_EXPERIENCES, DIETARY_PREFERENCES } from './UserPreference.js';

const ingredient = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: limits.ingredientName },
  normalizedName: { type: String, required: true, maxlength: limits.ingredientName },
  category: { type: String, enum: INGREDIENT_CATEGORIES, required: true },
  quantity: { type: Number, required: true, min: Number.MIN_VALUE, max: limits.quantity },
  unit: { type: String, enum: INGREDIENT_UNITS, required: true },
  optional: { type: Boolean, default: false },
  notes: { type: String, trim: true, maxlength: limits.notes, default: '' },
}, { _id: false });

const minutes = { type: Number, min: 0, max: limits.minutes, required: true, validate: Number.isInteger };
const schema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: limits.title },
  slug: { type: String, required: true, unique: true, match: SLUG_PATTERN, maxlength: limits.slug },
  summary: { type: String, trim: true, maxlength: limits.summary, default: '' },
  cuisine: { type: String, enum: CUISINE_OPTIONS, required: true },
  difficulty: { type: String, enum: COOKING_EXPERIENCES, required: true },
  diet: { type: String, enum: DIETARY_PREFERENCES, required: true },
  servings: { type: Number, min: 1, max: limits.servings, required: true, validate: Number.isInteger },
  prepMinutes: minutes,
  cookMinutes: minutes,
  totalMinutes: { type: Number, min: 1, max: limits.minutes * 2, required: true },
  ingredients: {
    type: [ingredient], required: true,
    validate: rows => rows.length <= limits.ingredients && rows.some(row => !row.optional),
  },
  steps: {
    type: [{ type: String, trim: true, required: true, maxlength: limits.instruction }],
    required: true, validate: rows => rows.length > 0 && rows.length <= limits.steps,
  },
  allergens: {
    type: [{ type: String, trim: true, required: true, maxlength: limits.allergen }],
    default: [], validate: rows => rows.length <= limits.allergens,
  },
  status: { type: String, enum: RECIPE_STATUSES, default: 'draft', required: true },
  customPhoto: { type: Buffer, select: false },
  photoKey: String,
  source: { type: String, enum: ['admin', 'catalog'], default: 'admin', immutable: true },
  catalogKey: {
    type: String, immutable: true, match: SLUG_PATTERN,
    required() { return this.source === 'catalog'; },
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId, ref: 'User', immutable: true,
    required() { return this.source !== 'catalog'; },
  },
}, {
  timestamps: true,
  optimisticConcurrency: true,
  toJSON: {
    transform(_doc, ret) {
      ret.id = String(ret._id);
      ret.version = ret.__v;
      delete ret._id;
      delete ret.__v;
      delete ret.createdBy;
      ret.imageKey = ret.photoKey ?? ret.catalogKey ?? ret.slug;
      delete ret.customPhoto;
      delete ret.photoKey;
      delete ret.catalogKey;
      return ret;
    },
  },
});

schema.pre('validate', function () {
  if (this.isNew && !this.slug && this.title) this.slug = slugFromTitle(this.title);
  this.totalMinutes = this.prepMinutes + this.cookMinutes;
  for (const row of this.ingredients ?? []) {
    row.normalizedName = normalizeIngredientName(row.name).normalizedName;
  }
});

schema.index({ status: 1, createdAt: -1, _id: -1 });
schema.index({ status: 1, title: 1, _id: 1 });
schema.index({ catalogKey: 1 }, { unique: true, sparse: true });
schema.index({ status: 1, totalMinutes: 1, _id: 1 });
schema.index({ status: 1, 'ingredients.normalizedName': 1 });

export const Recipe = mongoose.models.Recipe || mongoose.model('Recipe', schema);
