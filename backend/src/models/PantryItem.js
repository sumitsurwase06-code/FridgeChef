import mongoose from 'mongoose';
import { WASTE_REASONS } from '../constants/pantryConstants.js';
import { INGREDIENT_CATEGORIES, INGREDIENT_UNITS } from '../constants/ingredientCategories.js';
import { PANTRY_LIMITS as limits, PANTRY_SOURCES, PANTRY_STORAGE_LOCATIONS } from '../constants/pantryConstants.js';
import { normalizeIngredientName } from '../services/scan/ingredientNormalizationService.js';

const schema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
  name: { type: String, required: true, trim: true, maxlength: limits.MAX_NAME_LENGTH },
  normalizedName: { type: String, required: true, maxlength: limits.MAX_NAME_LENGTH },
  category: { type: String, enum: INGREDIENT_CATEGORIES, required: true, default: 'other' },
  quantity: { type: Number, required: true, min: 0, max: limits.MAX_QUANTITY },
  unit: { type: String, enum: INGREDIENT_UNITS, required: true },
  storageLocation: { type: String, enum: PANTRY_STORAGE_LOCATIONS, required: true, default: 'pantry' },
  purchaseDate: { type: Date, default: null },
  expiryDate: { type: Date, default: null },
  lowStockThreshold: { type: Number, min: 0, max: limits.MAX_QUANTITY, default: null },
  source: { type: String, enum: PANTRY_SOURCES, default: 'manual', immutable: true, required: true },
  scanId: { type: mongoose.Schema.Types.ObjectId, ref: 'IngredientScan', default: null, immutable: true },
  importKeys: { type: [String], default: undefined, select: false },
  archivedAt: { type: Date, select: false },
  waste: {
    type: [new mongoose.Schema({
      name: { type: String, required: true },
      quantity: { type: Number, required: true, min: 0 },
      unit: { type: String, enum: INGREDIENT_UNITS, required: true },
      reason: { type: String, enum: WASTE_REASONS, required: true },
      recordedAt: { type: Date, default: Date.now },
    })],
    select: false,
    default: undefined,
  },
  notes: { type: String, trim: true, maxlength: limits.MAX_NOTES_LENGTH, default: '' },
}, {
  timestamps: true,
  optimisticConcurrency: true,
  toJSON: {
    transform(_doc, ret) {
      ret.id = String(ret._id);
      ret.userId = String(ret.userId);
      if (ret.scanId) ret.scanId = String(ret.scanId);
      for (const key of ['purchaseDate', 'expiryDate']) {
        if (ret[key]) ret[key] = ret[key].toISOString().slice(0, 10);
      }
      delete ret._id;
      delete ret.__v;
      delete ret.importKeys;
      delete ret.waste;
      delete ret.archivedAt;
      return ret;
    },
  },
});

schema.pre('validate', function () {
  this.normalizedName = normalizeIngredientName(this.name).normalizedName;
  if (this.purchaseDate && this.expiryDate && this.expiryDate < this.purchaseDate) {
    this.invalidate('expiryDate', 'Expiry date cannot precede purchase date.');
  }
});

schema.index({ userId: 1, createdAt: -1, _id: -1 });
schema.index({ userId: 1, normalizedName: 1 });
schema.index({ userId: 1, expiryDate: 1, _id: 1 });
schema.index({ userId: 1, category: 1 });
schema.index({ userId: 1, 'waste.recordedAt': 1 }, {
  partialFilterExpression: { 'waste.recordedAt': { $exists: true } },
});
schema.index({ importKeys: 1 }, { unique: true, sparse: true });

export const PantryItem = mongoose.models.PantryItem || mongoose.model('PantryItem', schema);
