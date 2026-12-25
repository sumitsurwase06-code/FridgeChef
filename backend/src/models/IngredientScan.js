import mongoose from 'mongoose';
import {
  CERTAINTY_LEVELS,
  INGREDIENT_CATEGORIES,
  INGREDIENT_UNITS,
  SCAN_SOURCES,
  SCAN_STATUSES,
} from '../constants/ingredientCategories.js';

const detectedIngredientSubSchema = new mongoose.Schema(
  {
    itemId: { type: String, required: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    normalizedName: { type: String, required: true, trim: true, maxlength: 80 },
    category: { type: String, enum: INGREDIENT_CATEGORIES, required: true },
    quantity: { type: Number, min: 0, max: 10000, default: null },
    unit: { type: String, enum: INGREDIENT_UNITS, default: null },
    certainty: { type: String, enum: CERTAINTY_LEVELS, default: 'uncertain' },
  },
  { _id: false }
);

const confirmedIngredientSubSchema = new mongoose.Schema(
  {
    itemId: { type: String, required: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    normalizedName: { type: String, required: true, trim: true, maxlength: 80 },
    category: { type: String, enum: INGREDIENT_CATEGORIES, required: true },
    quantity: { type: Number, min: 0, max: 10000, default: null },
    unit: { type: String, enum: INGREDIENT_UNITS, default: null },
  },
  { _id: false }
);

const ingredientScanSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    source: {
      type: String,
      enum: SCAN_SOURCES,
      required: true,
    },
    status: {
      type: String,
      enum: SCAN_STATUSES,
      default: 'processing',
      index: true,
    },
    provider: {
      type: String,
      default: null,
    },
    model: {
      type: String,
      default: null,
    },
    promptVersion: {
      type: String,
      default: null,
    },
    detectedIngredients: {
      type: [detectedIngredientSubSchema],
      default: [],
    },
    confirmedIngredients: {
      type: [confirmedIngredientSubSchema],
      default: [],
    },
    warnings: {
      type: [String],
      default: [],
    },
    processingDurationMs: {
      type: Number,
      default: null,
    },
    errorCode: {
      type: String,
      default: null,
    },
    confirmedAt: {
      type: Date,
      default: null,
    },
    // Confirmed rows are immutable. Their positions also distinguish legacy duplicate item IDs.
    importedIndexes: { type: [Number], default: [] },
    importLockUntil: { type: Date, default: null },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = String(ret._id);
        ret.userId = String(ret.userId);
        delete ret._id;
        delete ret.__v;
        delete ret.importLockUntil;
        return ret;
      },
    },
  }
);

ingredientScanSchema.index({ userId: 1, createdAt: -1, _id: -1 });
ingredientScanSchema.index({ userId: 1, status: 1, createdAt: -1, _id: -1 });

export const IngredientScan =
  mongoose.models.IngredientScan ||
  mongoose.model('IngredientScan', ingredientScanSchema);
