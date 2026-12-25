import { PantryItem } from '../models/PantryItem.js';
import { Recipe } from '../models/Recipe.js';
import { expiryWindow } from './pantry/pantryService.js';
import { clean, requirements, matchIngredients } from './recipe/ingredientMatcher.js';

// Keep batch quantities in base units in memory only. Use earliest expiry first.
export function planningStock(rows) {
  const batches = rows.map(row => ({
    ...requirements([row])[0],
    expires: row.expiryDate?.getTime() ?? Infinity,
  })).sort((a, b) => a.expires - b.expires);

  function inventory(date) {
    const day = Date.parse(date);
    const stock = new Map();
    for (const { name, dimension, expires, amount } of batches) {
      if (expires < day || amount <= 0) continue;
      if (!stock.has(name)) stock.set(name, new Map());
      const quantities = stock.get(name);
      quantities.set(dimension, (quantities.get(dimension) ?? 0) + amount);
    }
    return stock;
  }

  function allocate(recipe, date, servings) {
    const day = Date.parse(date);
    for (const need of requirements(recipe.ingredients)) {
      if (need.optional) continue;
      let left = clean(need.amount * (servings / recipe.servings));
      for (const batch of batches) {
        if (batch.expires < day || batch.name !== need.name || batch.dimension !== need.dimension) continue;
        const taken = Math.min(left, batch.amount);
        batch.amount = clean(batch.amount - taken);
        left = clean(left - taken);
        if (left <= 0) break;
      }
    }
  }
  return { inventory, allocate };
}

export async function loadPlanningStock(userId, existing) {
  const { today } = expiryWindow();
  const [rows, recipes] = await Promise.all([
    PantryItem.find({ userId, archivedAt: null, quantity: { $gt: 0 },
      $or: [{ expiryDate: null }, { expiryDate: { $gte: today } }],
    }).select('name quantity unit expiryDate').lean(),
    Recipe.find({ _id: { $in: existing.map(entry => entry.recipeId) }, status: 'published' })
      .select('ingredients servings').lean(),
  ]);
  const stock = planningStock(rows);
  const byId = new Map(recipes.map(recipe => [String(recipe._id), recipe]));
  for (const entry of existing) {
    const recipe = byId.get(String(entry.recipeId));
    if (recipe) stock.allocate(recipe, entry.date, entry.servings);
  }
  return stock;
}

export function pantrySuggestions(stock, options, slots, servings, picks, strict, tracker) {
  const used = new Set();
  const entries = [];
  for (const [index, slot] of slots.entries()) {
    if (used.size === options.length) used.clear();
    const inventory = stock?.inventory(slot.date);
    const ranked = options.map((recipe, i) => {
      const match = inventory ? matchIngredients(recipe, inventory, servings) : null;
      const score = (match?.quantityCoverage ?? 0) + (picks?.[index] === i ? 8 : 0) - (used.has(i) ? 20 : 0)
        + (tracker?.score(slot.date, recipe.perServing) ?? 0);
      return { recipe, i, match, score };
    }).filter(row => !strict || row.match.readyToCook)
      .sort((a, b) => Number(!!b.match?.readyToCook) - Number(!!a.match?.readyToCook) || b.score - a.score);
    if (!ranked.length) continue;
    const { recipe, i, match } = ranked[0];
    used.add(i);
    stock?.allocate(recipe, slot.date, servings);
    tracker?.add(slot.date, recipe.perServing);
    entries.push({ ...slot, recipeId: String(recipe._id), servings,
      recipe: { title: recipe.title, imageKey: recipe.photoKey ?? recipe.catalogKey ?? recipe.slug, totalMinutes: recipe.totalMinutes, perServing: recipe.perServing },
      pantry: match && { ready: match.readyToCook, coverage: match.quantityCoverage, missing: match.missing },
    });
  }
  return entries;
}
