import { z } from 'zod';
import { WASTE_REASONS } from '../constants/pantryConstants.js';
import { INGREDIENT_CATEGORIES, INGREDIENT_UNITS } from '../constants/ingredientCategories.js';
import { PANTRY_LIMITS as limits, PANTRY_STORAGE_LOCATIONS } from '../constants/pantryConstants.js';

const name = z.string().trim().min(1).max(limits.MAX_NAME_LENGTH);
const category = z.enum(INGREDIENT_CATEGORIES);
const storageLocation = z.enum(PANTRY_STORAGE_LOCATIONS);
const quantity = z.number().nonnegative().max(limits.MAX_QUANTITY);
const date = z.iso.date().nullable().optional();

export const importScanSchema = z.strictObject({
  scanId: z.string().regex(/^[a-f0-9]{24}$/i),
  items: z.array(z.strictObject({
    index: z.number().int().min(0).max(49),
    quantity: quantity.positive(),
    unit: z.enum(INGREDIENT_UNITS),
    storageLocation,
    expiryDate: date,
    mergeInto: z.string().regex(/^[a-f0-9]{24}$/i).optional(),
  })).min(1).max(50).refine(rows => new Set(rows.map(row => row.index)).size === rows.length,
    'Choose each ingredient only once.'),
});

const fields = z.strictObject({
  name,
  category: category.optional(),
  quantity,
  unit: z.enum(INGREDIENT_UNITS),
  storageLocation: storageLocation.optional(),
  purchaseDate: date,
  expiryDate: date,
  lowStockThreshold: quantity.nullable().optional(),
  notes: z.string().trim().max(limits.MAX_NOTES_LENGTH).optional(),
});

export const createPantryItemSchema = fields.extend({ quantity: quantity.positive() });
const version = z.number().int().nonnegative();
export const updatePantryItemSchema = fields.partial().extend({ version: version.optional() })
  .refine(body => Object.keys(body).some(key => key !== 'version'), 'Provide at least one field to update.');

const adjustment = { quantity: quantity.positive(), version };
export const adjustStockSchema = z.discriminatedUnion('action', [
  z.strictObject({ ...adjustment, action: z.enum(['increase', 'decrease', 'consume']) }),
  z.strictObject({ ...adjustment, action: z.literal('waste'), reason: z.enum(WASTE_REASONS) }),
]);

export const pantryItemParamsSchema = z.strictObject({
  itemId: z.string().regex(/^[a-f0-9]{24}$/i, 'Invalid pantry item ID.'),
});

export const paginationSchema = z.strictObject({
  page: z.coerce.number().int().min(1).max(1000000).default(1),
  limit: z.coerce.number().int().min(1).max(limits.MAX_LIMIT).default(limits.DEFAULT_LIMIT),
});
export const listPantryItemsQuerySchema = paginationSchema.extend({
  includeSummary: z.enum(['true', 'false']).transform(value => value === 'true').optional(),
  expiry: z.enum(['fresh', 'unknown', 'expired', 'expiring_soon']).optional(),
  stock: z.enum(['in_stock', 'low_stock', 'out_of_stock']).optional(),
  sort: z.enum(['newest', 'oldest', 'name', 'expiry', 'quantity_asc', 'quantity_desc', 'storage']).optional(),
  search: name.optional(),
  category: category.optional(),
  storageLocation: storageLocation.optional(),
});
