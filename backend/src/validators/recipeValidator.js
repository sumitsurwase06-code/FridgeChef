import { z } from 'zod';
import { INGREDIENT_CATEGORIES, INGREDIENT_UNITS } from '../constants/ingredientCategories.js';
import { RECIPE_LIMITS as limits, RECIPE_STATUSES, SLUG_PATTERN } from '../constants/recipeConstants.js';
import { CUISINE_OPTIONS, COOKING_EXPERIENCES, DIETARY_PREFERENCES } from '../models/UserPreference.js';

const text = max => z.string().trim().min(1).max(max);
const slug = text(limits.slug).regex(SLUG_PATTERN, 'Use lowercase letters, numbers and single hyphens.');
const minutes = z.number().int().min(0).max(limits.minutes);
const ingredient = z.strictObject({
  name: text(limits.ingredientName),
  category: z.enum(INGREDIENT_CATEGORIES),
  quantity: z.number().positive().max(limits.quantity),
  unit: z.enum(INGREDIENT_UNITS),
  notes: z.string().trim().max(limits.notes).optional(),
  optional: z.boolean().optional(),
});

export const createRecipeSchema = z.strictObject({
  title: text(limits.title),
  slug: slug.optional(),
  summary: z.string().trim().max(limits.summary).optional(),
  cuisine: z.enum(CUISINE_OPTIONS),
  difficulty: z.enum(COOKING_EXPERIENCES),
  diet: z.enum(DIETARY_PREFERENCES),
  servings: z.number().int().min(1).max(limits.servings),
  prepMinutes: minutes,
  cookMinutes: minutes,
  ingredients: z.array(ingredient).min(1).max(limits.ingredients)
    .refine(rows => rows.some(row => !row.optional), 'Include a required ingredient.'),
  steps: z.array(text(limits.instruction)).min(1).max(limits.steps),
  allergens: z.array(text(limits.allergen)).max(limits.allergens).optional(),
  status: z.enum(RECIPE_STATUSES).optional(),
});

export const updateRecipeSchema = createRecipeSchema.partial()
  .extend({ removePhoto: z.literal(true).optional(), version: z.number().int().nonnegative().optional() })
  .refine(body => Object.keys(body).some(key => key !== 'version'), 'Provide a recipe field to update.');

export const idParams = z.strictObject({ recipeId: z.string().regex(/^[a-f\d]{24}$/i) });
export const slugParams = z.strictObject({ slug });
export const recipeFilters = z.strictObject({
  page: z.coerce.number().int().min(1).max(1000000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: text(limits.title).optional(),
  cuisine: z.enum(CUISINE_OPTIONS).optional(),
  difficulty: z.enum(COOKING_EXPERIENCES).optional(),
  diet: z.enum(DIETARY_PREFERENCES).optional(),
  maxMinutes: z.coerce.number().int().min(1).max(limits.minutes * 2).optional(),
  status: z.enum(RECIPE_STATUSES).default('published'),
  sort: z.enum(['newest', 'title', 'quickest']).default('newest'),
});

export const matchOptions = z.strictObject({
  servings: z.coerce.number().int().min(1).max(limits.servings).optional(),
});

export const nutritionOptions = z.strictObject({
  servings: matchOptions.shape.servings,
  includeOptional: z.enum(['true', 'false']).default('true').transform(value => value === 'true'),
});

export const calculationBody = z.strictObject({
  servings: z.number().int().min(1).max(limits.servings).default(1),
  ingredients: z.array(ingredient.extend({ category: ingredient.shape.category.optional() }))
    .min(1).max(limits.ingredients),
});

export const matchFilters = recipeFilters.omit({ status: true, sort: true }).extend({
  compatibleOnly: z.enum(['true', 'false']).transform(value => value === 'true').optional(),
  ...matchOptions.shape,
  readyOnly: z.enum(['true', 'false']).transform(value => value === 'true').optional(),
  minMatch: z.coerce.number().min(0).max(100).default(0),
});

export const activityBody = z.strictObject({ event: z.enum(['viewed', 'cooked']) });
export const historyFilters = matchFilters.extend(activityBody.shape);
export const reviewPage = recipeFilters.pick({ page: true });
export const reviewBody = z.strictObject({
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(1000).default(''),
});

export const reportBody = z.strictObject({
  reason: z.enum(['spam', 'abuse', 'unsafe', 'privacy', 'other']),
  updatedAt: z.iso.datetime(),
});
