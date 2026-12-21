import { z } from 'zod';
import {
  COOKING_EXPERIENCES,
  CUISINE_OPTIONS,
  DIETARY_PREFERENCES,
} from '../models/UserPreference.js';

const stringChipArraySchema = z
  .array(
    z
      .string()
      .trim()
      .min(1, 'Item cannot be empty.')
      .max(60, 'Item must not exceed 60 characters.')
  )
  .max(30, 'Too many items selected.');

export const preferenceBodySchema = z
  .object({
    dietaryPreference: z.enum(DIETARY_PREFERENCES, {
      errorMap: () => ({ message: 'Invalid dietary preference.' }),
    }),
    preferredCuisines: z
      .array(z.enum(CUISINE_OPTIONS))
      .max(15, 'Too many cuisines selected.')
      .default([]),
    allergies: stringChipArraySchema.default([]),
    excludedIngredients: stringChipArraySchema.default([]),
    defaultServings: z.coerce
      .number()
      .int('Default servings must be a whole number.')
      .min(1, 'Default servings must be at least 1.')
      .max(20, 'Default servings must not exceed 20.'),
    maximumCookingTime: z.coerce
      .number()
      .int('Maximum cooking time must be a whole number.')
      .min(5, 'Maximum cooking time must be at least 5 minutes.')
      .max(300, 'Maximum cooking time must not exceed 300 minutes.'),
    cookingExperience: z.enum(COOKING_EXPERIENCES, {
      errorMap: () => ({ message: 'Invalid cooking experience level.' }),
    }),
    preferHighProtein: z.boolean().default(false),
  })
  .strict();
