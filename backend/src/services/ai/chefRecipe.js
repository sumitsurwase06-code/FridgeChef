import { measure } from './chefMeasures.js';
import { z } from 'zod';
import { restrictionCheck } from '../recipe/restrictions.js';
import { AppError } from '../../utils/AppError.js';
import { ERROR_CODES } from '../../constants/errorCodes.js';

const line = z.string().trim().min(1);
const nutrient = z.number().nonnegative().max(10000);
const schema = z.strictObject({
  title: line.max(120),
  servings: z.number().int().min(1).max(20),
  minutes: z.number().int().min(1).max(1440),
  ingredients: z.array(measure.extend({ name: line.max(80) })).min(1).max(40),
  steps: z.array(line.max(700)).min(1).max(25),
  perServing: z.strictObject({ caloriesKcal: nutrient.min(1), proteinG: nutrient, carbsG: nutrient, fatG: nutrient }),
  notes: line.max(500),
});

export const recipeConfig = {
  responseMimeType: 'application/json',
  responseJsonSchema: z.toJSONSchema(schema, { target: 'openapi-3.0' }),
};

export function parseRecipe(text, profile) {
  let recipe;
  try {
    recipe = schema.parse(JSON.parse(text));
    recipe.ingredients = recipe.ingredients.map(row => ({ ...row, amount: row.quantity + ' ' + row.unit }));
  } catch {
    throw new AppError('Incomplete recipe. Try again.', 502, ERROR_CODES.AI_RESPONSE_INVALID);
  }
  if (profile && restrictionCheck(profile)({ diet: profile.dietaryPreference, allergens: [],
    ingredients: recipe.ingredients }).status === 'conflict') {
    throw new AppError('Recipe conflicts with saved restrictions.', 422, 'RECIPE_CONFLICT');
  }
  return recipe;
}

export function recipeText(recipe) {
  const n = recipe.perServing;
  return [
    recipe.title, recipe.servings + ' servings | ' + recipe.minutes + ' min',
    ...recipe.ingredients.map(i => i.amount + ' ' + i.name),
    ...recipe.steps.map((step, i) => (i + 1) + '. ' + step),
    'Estimated per serving: ' + n.caloriesKcal + ' kcal, protein ' + n.proteinG + ' g, carbs ' + n.carbsG + ' g, fat ' + n.fatG + ' g.',
    recipe.notes,
  ].join('\n');
}
