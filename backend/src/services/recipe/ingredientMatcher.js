import { normalizeIngredientName } from '../scan/ingredientNormalizationService.js';

// Recipe measures use a 240 ml cup. Never infer density or individual piece weights.
const measures = {
  g: ['mass', 1], kg: ['mass', 1000],
  ml: ['volume', 1], l: ['volume', 1000], cup: ['volume', 240],
  tbsp: ['volume', 15], tsp: ['volume', 5],
  piece: ['count', 1],
};

function identity(row) {
  // Resolve old pantry names with the current catalog aliases too.
  return normalizeIngredientName(row.name).normalizedName;
}

export function ingredientMeasure(row) {
  const [dimension, factor] = measures[row.unit];
  return { key: JSON.stringify([identity(row).toLowerCase(), dimension]), factor };
}

export function clean(value) {
  return Number(value.toPrecision(14));
}

export function indexPantry(batches) {
  const inventory = new Map();
  for (const batch of batches) {
    const name = identity(batch);
    const [dimension, factor] = measures[batch.unit];
    if (!inventory.has(name)) inventory.set(name, new Map());
    const quantities = inventory.get(name);
    quantities.set(dimension, (quantities.get(dimension) ?? 0) + batch.quantity * factor);
  }
  return inventory;
}

// Allocate a private inventory snapshot once across the whole shopping selection.
export function shoppingShortfalls(rows, inventory) {
  const remaining = new Array(rows.length);
  const ordered = rows.map((row, index) => ({ row, index }))
    .sort((a, b) => Number(!!a.row.optional) - Number(!!b.row.optional));
  for (const { row, index } of ordered) {
    const [dimension, factor] = measures[row.unit];
    const stock = inventory.get(identity(row));
    const available = stock?.get(dimension) ?? 0;
    const required = row.quantity * factor;
    const difference = required - available;
    // Scaling repeating fractions can leave a negligible residual in base units.
    const tolerance = Math.max(required, available) * 1e-10;
    remaining[index] = difference <= tolerance ? 0 : clean(difference / factor);
    if (available) stock.set(dimension, Math.max(0, -difference));
  }
  return remaining;
}

export function requirements(ingredients) {
  const groups = new Map();
  for (const row of ingredients) {
    const name = identity(row);
    const [dimension, factor] = measures[row.unit];
    const key = JSON.stringify([name, dimension, Boolean(row.optional)]);
    if (!groups.has(key)) {
      groups.set(key, { name, dimension, unit: row.unit, factor, optional: Boolean(row.optional), amount: 0 });
    }
    groups.get(key).amount += row.quantity * factor;
  }
  // Required quantities take priority when the same ingredient also appears as a garnish.
  return [...groups.values()].sort((a, b) => Number(a.optional) - Number(b.optional));
}

export function matchIngredients(recipe, inventory, servings = recipe.servings) {
  const scale = servings / recipe.servings;
  const matched = [];
  const missing = [];
  const optional = [];
  const reserved = new Map();
  let coverage = 0;

  for (const row of requirements(recipe.ingredients)) {
    const { name, unit, dimension, factor } = row;
    const stock = inventory.get(name);
    const key = JSON.stringify([name, dimension]);
    const needed = clean(row.amount * scale);
    const usable = clean(Math.max(0, (stock?.get(dimension) ?? 0) - (reserved.get(key) ?? 0)));
    const shortfall = clean(Math.max(0, needed - usable));
    const status = shortfall === 0 ? 'matched' : usable > 0 ? 'insufficient'
      : stock && !stock.has(dimension) ? 'incompatible_unit' : 'missing';
    const detail = {
      name, unit, status, required: clean(needed / factor),
      available: clean(usable / factor), shortfall: clean(shortfall / factor),
    };
    if (row.optional) {
      optional.push(detail);
      continue;
    }
    reserved.set(key, needed);
    coverage += Math.min(1, usable / needed);
    if (shortfall === 0) matched.push(detail);
    else missing.push(detail);
  }

  const requiredCount = matched.length + missing.length;
  return {
    servings, requiredCount, matchedCount: matched.length, missingCount: missing.length,
    readyToCook: missing.length === 0 && requiredCount > 0,
    matchPercentage: requiredCount ? Number((100 * matched.length / requiredCount).toFixed(2)) : 0,
    quantityCoverage: requiredCount ? Number((100 * coverage / requiredCount).toFixed(2)) : 0,
    matched, missing, optional,
  };
}
