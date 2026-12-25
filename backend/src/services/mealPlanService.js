import { PlannedMeal } from '../models/PlannedMeal.js';
import { recordPlanChange } from './mealPlanHistory.js';
import { Recipe } from '../models/Recipe.js';
import { getTargets } from '../models/NutritionGoal.js';
import { recipePortions } from './nutrition/planner.js';
import { UserPreference } from '../models/UserPreference.js';
import { restrictionCheck } from './recipe/restrictions.js';
import { publishedRecipe } from './recipe/matchingService.js';
import { mealTypes } from '../constants/mealTypes.js';
import { AppError } from '../utils/AppError.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { ERROR_CODES } from '../constants/errorCodes.js';

function requireMeal(row) {
  if (!row) throw new AppError('Planned meal not found.', HTTP_STATUS.NOT_FOUND, ERROR_CODES.NOT_FOUND);
  return row;
}

export function preferences(userId) {
  return UserPreference.findOne({ userId }).select('dietaryPreference allergies excludedIngredients -_id').lean();
}

async function views(rows, profile) {
  const check = restrictionCheck(profile);
  const recipes = await Recipe.find({ _id: { $in: rows.map(row => row.recipeId) }, status: 'published' })
    .select('title slug catalogKey photoKey totalMinutes ingredients allergens diet servings').lean();
  const portions = await recipePortions(recipes);
  const previews = new Map(recipes.map(recipe => [String(recipe._id), {
    title: recipe.title, imageKey: recipe.photoKey ?? recipe.catalogKey ?? recipe.slug, totalMinutes: recipe.totalMinutes,
    compatibility: check(recipe),
    perServing: portions.get(String(recipe._id)),
  }]));
  return rows.map(({ _id, recipeId, date, meal, servings }) => ({
    id: String(_id), date, meal, servings, recipeId: String(recipeId), recipe: previews.get(String(recipeId)) ?? null,
  }));
}

export async function planRows(userId, start, days) {
  const cursor = new Date(start);
  cursor.setUTCDate(cursor.getUTCDate() + days - 1);
  if (cursor.getUTCFullYear() > 9999) {
    throw new AppError('Date range exceeds supported years.', HTTP_STATUS.BAD_REQUEST, ERROR_CODES.VALIDATION_ERROR);
  }
  const end = cursor.toISOString().slice(0, 10);
  const rows = await PlannedMeal.find({ userId, date: { $gte: start, $lte: end } }).sort({ date: 1, _id: 1 }).lean();
  rows.sort((a, b) => a.date.localeCompare(b.date) || mealTypes.indexOf(a.meal) - mealTypes.indexOf(b.meal));
  return { rows, end };
}

export async function listPlan(userId, start, days) {
  const { rows, end } = await planRows(userId, start, days);
  const [filters, targets] = await Promise.all([preferences(userId), getTargets(userId)]);
  return { start, end, filters, targets, entries: await views(rows, filters) };
}

export async function getMeal(userId, id) {
  const row = requireMeal(await PlannedMeal.findOne({ _id: id, userId }).lean());
  return (await views([row], await preferences(userId)))[0];
}

export async function saveMeal(userId, body, id, expected) {
  const current = id ? requireMeal(await PlannedMeal.findOne({ _id: id, userId }).lean()) : null;
  const [recipe, profile] = await Promise.all([
    publishedRecipe(body.recipeId ?? current.recipeId), preferences(userId),
  ]);
  const compatibility = restrictionCheck(profile)(recipe);
  if (compatibility.status === 'conflict') {
    throw new AppError('This dish conflicts with your saved dietary settings. Choose another recipe.',
      HTTP_STATUS.UNPROCESSABLE_ENTITY, ERROR_CODES.MEAL_RESTRICTION_CONFLICT, compatibility.conflicts);
  }
  try {
    const condition = expected ? { recipeId: expected.recipeId, date: expected.date, meal: expected.meal, servings: expected.servings }
      : { recipeId: current?.recipeId };
    const row = id
      ? await PlannedMeal.findOneAndUpdate({ _id: id, userId, ...condition }, { $set: body },
        { runValidators: true, returnDocument: 'before' })
      : await PlannedMeal.create({ ...body, userId });
    if (!row) throw new AppError('Meal changed. Refresh the plan and retry.', 409, ERROR_CODES.MEAL_PLAN_CONFLICT);
    const updated = id ? { ...row.toObject(), ...body, recipeId: recipe._id } : row;
    await recordPlanChange(userId, id ? row : null, updated, recipe.title);
    return (await views([updated], profile))[0];
  } catch (error) {
    if (error.code !== 11000) throw error;
    throw new AppError('Recipe already planned for this meal. Edit its servings instead.',
      HTTP_STATUS.CONFLICT, ERROR_CODES.MEAL_PLAN_CONFLICT);
  }
}

export async function removeMeal(userId, id) {
  const removed = requireMeal(await PlannedMeal.findOneAndDelete({ _id: id, userId }));
  await recordPlanChange(userId, removed, null);
}
