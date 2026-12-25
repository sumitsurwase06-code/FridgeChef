import { z } from 'zod';
import {
  INGREDIENT_CATEGORIES,
  INGREDIENT_UNITS,
  SCAN_STATUSES,
} from '../constants/ingredientCategories.js';

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;

export const scanIdParamsSchema = z.object({
  scanId: z
    .string()
    .trim()
    .regex(OBJECT_ID_REGEX, 'Invalid scan identifier.'),
});

export const scanIngredientInputSchema = z
  .object({
    itemId: z.string().trim().max(80).optional(),
    name: z
      .string({ required_error: 'Ingredient name is required.' })
      .trim()
      .min(1, 'Ingredient name is required.')
      .max(80, 'Ingredient name must not exceed 80 characters.'),
    category: z.enum(INGREDIENT_CATEGORIES, {
      errorMap: () => ({ message: 'Invalid ingredient category.' }),
    }),
    quantity: z
      .union([
        z.coerce.number().finite().positive('Quantity must be greater than 0.').max(10000),
        z.null(),
      ])
      .optional()
      .transform((v) => (v === undefined ? null : v)),
    unit: z
      .union([z.enum(INGREDIENT_UNITS), z.null()])
      .optional()
      .transform((v) => (v === undefined ? null : v)),
  })
  .strict();

export const confirmScanBodySchema = z
  .object({
    ingredients: z
      .array(scanIngredientInputSchema)
      .min(1, 'Please confirm at least one ingredient.')
      .max(50, 'Cannot exceed 50 ingredients per scan.'),
  })
  .strict();

export const manualScanBodySchema = z
  .object({
    ingredients: z
      .array(scanIngredientInputSchema)
      .min(1, 'Please add at least one ingredient.')
      .max(50, 'Cannot exceed 50 ingredients per scan.'),
  })
  .strict();

export const listScansQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(1000000).default(1),
  view: z.enum(['summary', 'full']).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  status: z.enum(SCAN_STATUSES).optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});
