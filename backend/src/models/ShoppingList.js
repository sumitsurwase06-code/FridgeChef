import mongoose from 'mongoose';
import { INGREDIENT_CATEGORIES, INGREDIENT_UNITS } from '../constants/ingredientCategories.js';
import { PANTRY_LIMITS as limits } from '../constants/pantryConstants.js';

export const MAX_ITEMS = 500;

const item = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: limits.MAX_NAME_LENGTH },
  quantity: { type: Number, required: true, min: Number.MIN_VALUE, max: limits.MAX_QUANTITY },
  unit: { type: String, required: true, enum: INGREDIENT_UNITS },
  category: { type: String, enum: INGREDIENT_CATEGORIES, default: 'other' },
  notes: { type: String, trim: true, maxlength: limits.MAX_NOTES_LENGTH, default: '' },
  purchased: { type: Boolean, default: false },
  transferLocation: String,
  transferred: Boolean,
});

const schema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
  name: { type: String, required: true, trim: true, maxlength: limits.MAX_NAME_LENGTH },
  itemsRevision: { type: Number, default: 0 },
  items: { type: [item], validate: rows => rows.length <= MAX_ITEMS },
}, { timestamps: true, versionKey: false });

schema.index({ userId: 1, updatedAt: -1, _id: -1 });
export const ShoppingList = mongoose.models.ShoppingList || mongoose.model('ShoppingList', schema);
