import { Recipe } from '../models/Recipe.js';
import { AppError } from '../utils/AppError.js';
import { ERROR_CODES } from '../constants/errorCodes.js';
import { PlannedMeal } from '../models/PlannedMeal.js';
import { recordPlanChange } from './mealPlanHistory.js';
import { UserPreference } from '../models/UserPreference.js';
import { preferenceFilter, recommendation } from './recipe/preferences.js';
import { selectRecipes } from './ai/mealPlanner.js';
import { listPlan } from './mealPlanService.js';
import { mealTypes } from '../constants/mealTypes.js';
import { loadPlanningStock, pantrySuggestions } from './planningPantry.js';
import { matchIngredients } from './recipe/ingredientMatcher.js';
import { recipePortions, goalTracker } from './nutrition/planner.js';

const key = row => row.date + ':' + row.meal;

async function eligible(userId, filter = {}) {
  const [profile, recipes] = await Promise.all([
    UserPreference.findOne({ userId }).lean(),
    Recipe.find({ status: 'published', ...filter })
      .select('title cuisine difficulty ingredients allergens diet totalMinutes slug catalogKey photoKey servings').lean(),
  ]);
  return { profile, recipes: recipes.filter(preferenceFilter(profile)) };
}

export async function previewPlan(userId, { start, days, meals, servings, mode, pantry = 'off', useGoals = true, original, exclude = [] }, candidate) {
  const { entries: scheduled, targets } = await listPlan(userId, start, days);
  const entries = scheduled.filter(row => row.id !== original?.id);
  const blocked = new Set(exclude.map(value => value.toLowerCase()));
  if (original) {
    const current = scheduled.find(row => row.id === original.id);
    if (!current) throw new AppError('Planned meal not found.', 404, ERROR_CODES.NOT_FOUND);
    if (key(current) !== key(original) || current.servings !== original.servings || current.recipeId !== original.recipeId) {
      throw new AppError('Meal changed. Refresh the plan and retry.', 409, ERROR_CODES.MEAL_PLAN_CONFLICT);
    }
    for (const row of scheduled) if (key(row) === key(original)) blocked.add(row.recipeId);
  }
  const occupied = new Set(entries.map(key));
  const slots = [];
  const cursor = new Date(start);
  for (let i = 0; i < days; i++) {
    const date = cursor.toISOString().slice(0, 10);
    for (const meal of mealTypes) {
      const slot = { date, meal };
      if (original ? key(slot) === key(original) : meals.includes(meal) && !occupied.has(key(slot))) slots.push(slot);
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  if (!slots.length) return { entries: [], reason: 'full' };
  const filter = { $nin: [...blocked] };
  if (candidate) filter.$eq = candidate;
  const { profile, recipes } = await eligible(userId, { _id: filter });
  if (!recipes.length) return { entries: [], reason: 'no_matches' };
  const neutral = { matchPercentage: 0, quantityCoverage: 0, readyToCook: false };
  const portions = original?.servings ?? servings ?? profile?.defaultServings ?? 1;
  const tracker = useGoals && targets && Object.keys(targets).length ? goalTracker(targets, entries) : null;
  const nutrition = await recipePortions(recipes);
  const report = {
    targets, goalsApplied: Boolean(tracker),
    existing: entries.map(row => ({ date: row.date, recipe: { perServing: row.recipe?.perServing ?? null } })),
  };
  const stock = pantry === 'off' ? null : await loadPlanningStock(userId, entries);
  const initial = stock?.inventory(slots[0].date);
  const options = recipes.map(recipe => ({
    recipe, score: recommendation(recipe, initial ? matchIngredients(recipe, initial, portions) : neutral, profile).score,
  })).sort((a, b) => b.score - a.score || a.recipe.title.localeCompare(b.recipe.title))
    .slice(0, stock || tracker ? recipes.length : 60).map(({ recipe }) => ({
      ...recipe, perServing: nutrition.get(String(recipe._id)),
    }));
  const picks = mode === 'ai' ? await selectRecipes(options.slice(0, 60), slots) : null;
  if (stock || tracker) {
    const suggestions = pantrySuggestions(stock, options, slots, portions, picks, pantry === 'only', tracker);
    return { ...report, entries: suggestions, source: picks ? 'gemini' : 'local',
      unfilled: slots.length - suggestions.length, reason: suggestions.length ? undefined : 'insufficient_stock' };
  }
  const used = new Set();
  const suggestions = slots.map((slot, index) => {
    if (used.size === options.length) used.clear();
    let choice = picks?.[index] ?? index % options.length;
    if (used.has(choice)) choice = options.findIndex((_, i) => !used.has(i));
    used.add(choice);
    const recipe = options[choice];
    return { ...slot, recipeId: String(recipe._id), servings: portions,
      recipe: { title: recipe.title, imageKey: recipe.photoKey ?? recipe.catalogKey ?? recipe.slug, totalMinutes: recipe.totalMinutes, perServing: recipe.perServing } };
  });
  return { ...report, entries: suggestions, source: picks ? 'gemini' : 'local' };
}

export async function applyPlan(userId, entries, window) {
  const ids = entries.map(row => row.recipeId);
  const { recipes } = await eligible(userId, { _id: { $in: ids } });
  const allowed = new Map(recipes.map(row => [String(row._id), row]));
  const existing = window ? (await listPlan(userId, window.start, window.days)).entries
    : await PlannedMeal.find({ userId, date: { $in: entries.map(row => row.date) } })
    .select('date meal').lean();
  const stock = window ? await loadPlanningStock(userId, existing) : null;
  const occupied = new Set(existing.map(key));
  let added = 0;
  for (const entry of entries) {
    if (occupied.has(key(entry)) || !allowed.has(entry.recipeId)) continue;
    const recipe = allowed.get(entry.recipeId);
    if (stock && !matchIngredients(recipe, stock.inventory(entry.date), entry.servings).readyToCook) continue;
    try {
      const created = await PlannedMeal.create({ ...entry, userId });
      await recordPlanChange(userId, null, created, recipe.title, true);
      stock?.allocate(recipe, entry.date, entry.servings);
      added++;
    } catch (error) {
      if (error.code !== 11000) throw error;
    }
    occupied.add(key(entry));
  }
  return { added, skipped: entries.length - added };
}
