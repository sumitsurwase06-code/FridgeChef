import { portions, estimates } from '../../data/nutrition/portions.js';
import { lookupNutrition, nutritionKey } from './nutritionService.js';

const volumeMl = { ml: 1, l: 1000, cup: 240, tbsp: 15, tsp: 5 };
export const nutrients = ['caloriesKcal', 'proteinG', 'carbsG', 'fatG', 'fiberG', 'sodiumMg'];
const fields = fn => Object.fromEntries(nutrients.map(key => [key, fn(key)]));
const round = value => value === null ? null : Number(value.toFixed(3));

export async function nutritionFor(ingredients, servings = 1) {
  const rows = await lookupNutrition(ingredients.map(row => row.name));
  const references = new Map(rows.filter(row => row.ingredient)
    .map(({ ingredient }) => [ingredient.normalizedName, ingredient]));
  return calculateNutrition(ingredients, references, servings);
}

// Estimate energy shares separately from the food database's reported kcal.
function macroPercentages({ proteinG, carbsG, fatG }) {
  if ([proteinG, carbsG, fatG].includes(null)) return null;
  const kcal = [proteinG * 4, carbsG * 4, fatG * 9];
  const total = kcal.reduce((a, b) => a + b, 0);
  if (!total) return null;
  // Allocate the remaining tenths to the largest fractions so the labels add to 100%.
  const exact = kcal.map(value => 1000 * value / total);
  const tenths = exact.map(Math.floor);
  const remaining = 1000 - tenths.reduce((a, b) => a + b, 0);
  const order = [0, 1, 2].sort((a, b) => (exact[b] - tenths[b]) - (exact[a] - tenths[a]));
  for (const i of order.slice(0, remaining)) tenths[i]++;
  return { protein: tenths[0] / 10, carbs: tenths[1] / 10, fat: tenths[2] / 10 };
}

export function weightFor({ name, quantity, unit }, weights) {
  if (unit === 'g' || unit === 'kg') {
    return { grams: quantity * (unit === 'kg' ? 1000 : 1), basis: 'mass' };
  }
  const referenceUnit = unit === 'piece' ? 'piece' : 'cup';
  const grams = weights?.[referenceUnit];
  if (grams && (unit === 'piece' || Object.hasOwn(volumeMl, unit))) {
    const factor = unit === 'piece' ? 1 : volumeMl[unit] / volumeMl.cup;
    return { grams: quantity * factor * grams, basis: 'estimate', referenceUnit, gramsPerReferenceUnit: grams };
  }
  const key = nutritionKey(name);
  const estimated = Object.hasOwn(estimates, key);
  const row = estimated ? estimates[key] : portions[key];
  if (!row) return null;
  const measure = Object.hasOwn(row, unit) ? unit :
    Object.keys(row).find(key => volumeMl[key] && volumeMl[unit]);
  if (!measure) return null;
  const factor = measure === unit ? 1 : volumeMl[unit] / volumeMl[measure];
  return {
    grams: quantity * factor * row[measure],
    basis: estimated ? 'estimate' : 'usda',
    referenceUnit: measure,
    gramsPerReferenceUnit: row[measure],
  };
}

export function calculateNutrition(ingredients, references, servings = 1) {
  if (!Number.isInteger(servings) || servings < 1) throw new RangeError('Expected a positive serving count');
  const totals = fields(() => 0);
  const rows = ingredients.map(row => {
    const reference = references.get(nutritionKey(row.name));
    const weight = weightFor(row, reference?.weights);
    const issue = !reference ? 'missing_reference' : !weight ? 'unknown_weight' : null;
    const values = fields(key => {
      const value = reference?.per100g[key];
      if (issue || value == null) {
        totals[key] = null;
        return null;
      }
      const contribution = value * weight.grams / 100;
      if (totals[key] !== null) totals[key] += contribution;
      return contribution;
    });
    return {
      name: row.name, quantity: row.quantity, unit: row.unit, optional: Boolean(row.optional),
      weight: weight && { ...weight, grams: round(weight.grams) },
      sourceMatch: reference?.source.match ?? null, issue, nutrients: fields(key => round(values[key])),
      perServing: {
        grams: weight ? round(weight.grams / servings) : null,
        caloriesKcal: values.caloriesKcal === null ? null : round(values.caloriesKcal / servings),
      },
    };
  });
  return {
    servings,
    totals: fields(key => round(totals[key])),
    perServing: fields(key => totals[key] === null ? null : round(totals[key] / servings)),
    macroPercentages: macroPercentages(totals),
    unavailable: nutrients.filter(key => totals[key] === null),
    ingredients: rows,
  };
}
