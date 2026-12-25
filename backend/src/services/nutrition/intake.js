import { FoodEntry } from '../../models/FoodEntry.js';
import { getTargets } from '../../models/NutritionGoal.js';
import { publishedRecipe } from '../recipe/matchingService.js';
import { nutrients, nutritionFor } from './calculator.js';
import { AppError } from '../../utils/AppError.js';
import { ERROR_CODES } from '../../constants/errorCodes.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';

const values = fn => Object.fromEntries(nutrients.map(key => [key, fn(key)]));
const round = number => Number(number.toFixed(3));

export function entryView(entry) {
  if (!entry) throw new AppError('Food entry not found.', HTTP_STATUS.NOT_FOUND, ERROR_CODES.NOT_FOUND);
  const { _id, name, meal, date, servings, perServing, recipeId, includeOptional } = entry;
  const consumed = values(key => perServing[key] == null ? null : round(perServing[key] * servings));
  return { ...(entry.aiEstimate && { aiEstimate: true }), id: String(_id), name, meal, date, servings, perServing, recipeId, includeOptional, consumed };
}

export async function logFood(userId, body) {
  const { date, meal, servings, recipeId, includeOptional } = body;
  let { name, perServing } = body;
  if (recipeId) {
    const recipe = await publishedRecipe(recipeId);
    const rows = recipe.ingredients.filter(row => includeOptional || !row.optional);
    name = recipe.title;
    perServing = (await nutritionFor(rows, recipe.servings)).perServing;
  }
  const entry = await FoodEntry.create({ userId, date, meal, servings, recipeId, includeOptional, name, perServing });
  return entryView(entry);
}

function sumEntries(entries) {
  return values(key => {
    if (entries.some(row => row.perServing[key] == null)) return null;
    return round(entries.reduce((sum, row) => sum + row.perServing[key] * row.servings, 0));
  });
}

export async function intakeTrends(userId, end, days) {
  // Use UTC only for calendar arithmetic, independent of server time zone.
  const cursor = new Date(end);
  cursor.setUTCDate(cursor.getUTCDate() - days + 1);
  const dates = Array.from({ length: days }, () => {
    const date = cursor.toISOString().slice(0, 10);
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    return date;
  });
  const [rows, targets] = await Promise.all([
    FoodEntry.find({ userId, date: { $gte: dates[0], $lte: end } }).select('date servings perServing -_id').lean(),
    getTargets(userId),
  ]);
  const groups = new Map(dates.map(date => [date, []]));
  for (const row of rows) groups.get(row.date).push(row);
  return {
    targets,
    series: dates.map(date => {
      const entries = groups.get(date);
      return { date, totals: entries.length ? sumEntries(entries) : null };
    }),
  };
}

export async function dailyIntake(userId, date) {
  const [rows, targets] = await Promise.all([
    FoodEntry.find({ userId, date }).sort({ createdAt: 1, _id: 1 }).lean(),
    getTargets(userId),
  ]);
  const entries = rows.map(entryView);
  const totals = sumEntries(entries);
  const remaining = values(key => targets?.[key] == null || totals[key] === null
    ? null : round(targets[key] - totals[key]));
  return { date, entries, totals, targets, remaining };
}
