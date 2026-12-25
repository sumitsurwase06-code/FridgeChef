import { calculateNutrition } from './calculator.js';
import { lookupNutrition } from './nutritionService.js';

// Resolve all ingredients in one query, even for a full week or catalog.
export async function recipePortions(recipes) {
  const names = new Set(recipes.flatMap(recipe => recipe.ingredients.map(row => row.name)));
  if (!names.size) return new Map();
  const rows = await lookupNutrition([...names]);
  const refs = new Map(rows.filter(row => row.ingredient)
    .map(({ ingredient }) => [ingredient.normalizedName, ingredient]));
  return new Map(recipes.map(recipe => [String(recipe._id),
    calculateNutrition(recipe.ingredients, refs, recipe.servings).perServing]));
}

// Track one personal serving per scheduled dish, independently for each day.
export function goalTracker(targets, existing) {
  const goals = Object.entries(targets);
  const days = new Map();
  function add(date, portion) {
    const totals = days.get(date) ?? {};
    for (const [key] of goals) {
      totals[key] = totals[key] === null || portion?.[key] == null ? null : (totals[key] ?? 0) + portion[key];
    }
    days.set(date, totals);
  }
  for (const entry of existing) add(entry.date, entry.recipe?.perServing);

  function score(date, portion) {
    const totals = days.get(date) ?? {};
    let points = 0;
    for (const [key, target] of goals) {
      if (totals[key] === null) continue;
      const amount = portion?.[key];
      if (amount == null) {
        points -= 1;
        continue;
      }
      const left = Math.max(0, target - (totals[key] ?? 0));
      if (key !== 'sodiumMg') points += Math.min(left, amount) / target;
      if (key === 'sodiumMg' || key === 'caloriesKcal') {
        points -= Math.min(2, 3 * Math.max(0, amount - left) / target);
      }
    }
    return 60 * points / goals.length;
  }
  return { add, score };
}
