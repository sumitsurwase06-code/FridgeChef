import { Recipe } from '../../models/Recipe.js';
import { RecipeHistory } from '../../models/RecipeActivity.js';
import { ratingSummaries } from './activityService.js';
import { User } from '../../models/User.js';
import { restrictionCheck } from './restrictions.js';
import { UserPreference } from '../../models/UserPreference.js';
import { preferenceFilter, recommendation } from './preferences.js';
import { PantryItem } from '../../models/PantryItem.js';
import { AppError } from '../../utils/AppError.js';
import { ERROR_CODES } from '../../constants/errorCodes.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { expiryWindow } from '../pantry/pantryService.js';
import { indexPantry, matchIngredients } from './ingredientMatcher.js';
import { catalogFilter } from './recipeService.js';

const projection = 'slug catalogKey photoKey title summary cuisine diet difficulty servings totalMinutes allergens ingredients';

export async function loadInventory(userId) {
  const { today } = expiryWindow();
  const batches = await PantryItem.find({
    userId, archivedAt: null, quantity: { $gt: 0 },
    $or: [{ expiryDate: null }, { expiryDate: { $gte: today } }],
  }).select('name quantity unit -_id').lean();
  return indexPantry(batches);
}

function evaluate({ _id, ingredients, catalogKey, photoKey, ...fields }, inventory, servings) {
  const match = matchIngredients({ ingredients, servings: fields.servings }, inventory, servings);
  return { recipe: { id: String(_id), imageKey: photoKey ?? catalogKey ?? fields.slug, ...fields }, match };
}

function compare(a, b) {
  return b.match.matchPercentage - a.match.matchPercentage ||
    b.match.quantityCoverage - a.match.quantityCoverage ||
    a.match.missingCount - b.match.missingCount ||
    a.recipe.totalMinutes - b.recipe.totalMinutes ||
    a.recipe.slug.localeCompare(b.recipe.slug, 'en');
}

export function listRecipeMatches(userId, query) {
  return rankedRecipes(userId, query);
}

export async function listRecommendations(userId, query) {
  const profile = await UserPreference.findOne({ userId }).lean();
  const { matches, pagination } = await rankedRecipes(userId, query, profile);
  return { recommendations: matches, pagination, personalized: Boolean(profile) };
}

export async function listSaved(userId, query) {
  const { matches, pagination } = await rankedRecipes(userId, query, undefined, true);
  return { saved: matches, pagination };
}

export async function listHistory(userId, query) {
  const { matches, pagination } = await rankedRecipes(userId, query);
  return { history: matches, pagination };
}

async function rankedRecipes(userId, query, profile, savedOnly = false) {
  const { page, limit, servings = profile?.defaultServings, minMatch, readyOnly } = query;
  const account = await User.findById(userId).select('savedRecipeIds').lean();
  const ids = account?.savedRecipeIds ?? [];
  const bookmarks = new Set(ids.map(String));
  const maxMinutes = profile ? Math.min(query.maxMinutes ?? Infinity, profile.maximumCookingTime) : query.maxMinutes;
  const filter = { ...catalogFilter({ ...query, maxMinutes }), status: 'published' };
  if (savedOnly) filter._id = { $in: ids };
  const dates = new Map();
  if (query.event) {
    const field = query.event === 'cooked' ? 'cookedAt' : 'viewedAt';
    const rows = await RecipeHistory.find({ userId, [field]: { $ne: null } }).select('recipeId ' + field + ' -_id').lean();
    filter._id = { $in: rows.map(row => row.recipeId) };
    for (const row of rows) dates.set(String(row.recipeId), row[field]);
  }
  if (filter._id && !filter._id.$in.length) {
    return { matches: [], pagination: { page, limit, total: 0, totalPages: 0 } };
  }
  const [inventory, restrictions] = await Promise.all([
    loadInventory(userId),
    query.compatibleOnly && profile === undefined ? UserPreference.findOne({ userId }).lean() : null,
  ]);
  const check = restrictionCheck(restrictions);
  const accept = restrictions ? recipe => check(recipe).status !== 'conflict' : preferenceFilter(profile);
  const order = (a, b) => query.event ? b.activityAt - a.activityAt || compare(a, b) : profile
    ? Number(b.match.readyToCook) - Number(a.match.readyToCook) ||
      b.recommendation.score - a.recommendation.score || compare(a, b)
    : compare(a, b);
  const offset = (page - 1) * limit;
  const end = offset + limit;
  // Score every eligible recipe, but retain only the best prefix plus a sorting buffer.
  const ranked = [];
  const trimAt = end + Math.max(64, end);
  let total = 0;
  const recipes = Recipe.find(filter).select(projection).lean().cursor({ batchSize: 64 });
  for await (const recipe of recipes) {
    if (!accept(recipe)) continue;
    const result = evaluate(recipe, inventory, servings);
    if (result.match.matchPercentage < minMatch || (readyOnly && !result.match.readyToCook)) continue;
    total++;
    result.saved = bookmarks.has(result.recipe.id);
    if (query.event) result.activityAt = dates.get(result.recipe.id);
    if (profile !== undefined) result.recommendation = recommendation(recipe, result.match, profile);
    ranked.push(result);
    if (ranked.length >= trimAt) {
      ranked.sort(order);
      ranked.length = end;
    }
  }
  const matches = ranked.sort(order).slice(offset, end);
  const ratings = await ratingSummaries(matches.map(item => item.recipe.id));
  for (const item of matches) item.rating = ratings.get(item.recipe.id) ?? { count: 0, average: null };
  return {
    matches,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

export async function publishedRecipe(recipeId) {
  const recipe = await Recipe.findOne({ _id: recipeId, status: 'published' }).select(projection).lean();
  if (!recipe) throw new AppError('Recipe not found.', HTTP_STATUS.NOT_FOUND, ERROR_CODES.RECIPE_NOT_FOUND);
  return recipe;
}

export async function getCompatibility(userId, recipeId) {
  const [recipe, profile] = await Promise.all([publishedRecipe(recipeId), UserPreference.findOne({ userId }).lean()]);
  return { recipeId, ...restrictionCheck(profile)(recipe) };
}

export async function getRecipeMatch(userId, recipeId, servings) {
  const recipe = await publishedRecipe(recipeId);
  return evaluate(recipe, await loadInventory(userId), servings);
}
