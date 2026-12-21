import { describe, it, expect } from 'vitest';
import { buildCatalog } from '../src/data/recipes/catalog.js';
import { indexPantry, matchIngredients } from '../src/services/recipe/ingredientMatcher.js';
import { restrictionCheck } from '../src/services/recipe/restrictions.js';

const catalog = buildCatalog();

describe('Recipe catalog verification', () => {
  it('contains at least the 102 baseline recipes and unique keys', () => {
    expect(catalog.length).toBeGreaterThanOrEqual(102);
    expect(new Set(catalog.map(row => row.slug)).size).toBe(catalog.length);
  });

  it.each(catalog)('matches exact stock and empty stock for $slug', recipe => {
    const stock = indexPantry(recipe.ingredients.filter(row => !row.optional));
    const full = matchIngredients(recipe, stock);
    expect(full).toMatchObject({ readyToCook: true, matchPercentage: 100, quantityCoverage: 100, missing: [] });
    const empty = matchIngredients(recipe, new Map());
    expect(empty).toMatchObject({ readyToCook: false, matchedCount: 0, matchPercentage: 0 });
    expect(empty.missingCount).toBe(full.requiredCount);
    for (const servings of [1, 50]) {
      const result = matchIngredients(recipe, stock, servings);
      expect(result.matchedCount + result.missingCount).toBe(full.requiredCount);
      expect(result.readyToCook).toBe(servings <= recipe.servings);
      for (const row of result.missing) expect(row.shortfall).toBeGreaterThan(0);
    }
  });

  it.each([
    ['Olives', 'Black Olive', true], ['Olives', 'Olive Oil', false],
    ['Raw Onion', 'Pyaz', true], ['Raw Onion', 'Cooked Onion', false],
    ['Cilantro', 'Coriander', true], ['Bell Peppers', 'Capsicum', true],
  ])('checks the saved exclusion %s against %s', (term, name, blocked) => {
    const check = restrictionCheck({ allergies: [], excludedIngredients: [term] });
    expect(check({ allergens: [], ingredients: [{ name }] }).status === 'conflict').toBe(blocked);
  });
});
