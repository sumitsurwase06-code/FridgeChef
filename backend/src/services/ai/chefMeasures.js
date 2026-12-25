import { ingredients } from '../../data/recipes/ingredients.js';
import { z } from 'zod';
import { ChefConversation, SavedChefRecipe } from '../../models/ChefConversation.js';
import { INGREDIENT_UNITS } from '../../constants/ingredientCategories.js';
import { normalizeIngredientName } from '../scan/ingredientNormalizationService.js';
import { AppError } from '../../utils/AppError.js';
import { ERROR_CODES } from '../../constants/errorCodes.js';

export const measure = z.strictObject({
  quantity: z.number().min(0.001).max(1000000),
  unit: z.enum(INGREDIENT_UNITS),
});
const id = z.string().regex(/^[a-f0-9]{24}$/i);
export const measures = z.array(measure).min(1).max(40);
export const chefSource = z.union([
  z.strictObject({ savedRecipeId: id }),
  z.strictObject({ chatId: id, index: z.number().int().min(0).max(99) }),
]);

export async function loadChefRecipe(userId, { savedRecipeId, chatId, index }) {
  if (savedRecipeId) {
    const saved = await SavedChefRecipe.findOne({ userId, _id: savedRecipeId }).lean();
    return saved?.recipe;
  }
  const chat = await ChefConversation.findOne({ userId, _id: chatId })
    .select({ turns: { $slice: [index, 1] } }).lean();
  return chat?.turns[0]?.recipe;
}

export function measuredRows(recipe, amounts) {
  if (!recipe) throw new AppError('Recipe unavailable.', 404, ERROR_CODES.RECIPE_NOT_FOUND);
  if (!amounts && !recipe.ingredients.every(row => row.quantity && row.unit)) return [];
  if (amounts && amounts.length !== recipe.ingredients.length) {
    throw new AppError('Review all ingredient quantities.', 400, ERROR_CODES.VALIDATION_ERROR);
  }
  return recipe.ingredients.map((row, i) => {
    const { quantity, unit } = amounts?.[i] ?? row;
    const { normalizedName } = normalizeIngredientName(row.name);
    if (!normalizedName || normalizedName.length > 80 || row.name.length > 80) {
      throw new AppError('Ingredient name unsupported.', 400, ERROR_CODES.VALIDATION_ERROR);
    }
    return { name: row.name, normalizedName, quantity, unit, category: ingredients.get(normalizedName)?.category ?? 'other' };
  });
}
