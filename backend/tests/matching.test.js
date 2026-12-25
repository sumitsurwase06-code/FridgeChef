import { expect, it } from 'vitest';
import { indexPantry, matchIngredients, shoppingShortfalls } from '../src/services/recipe/ingredientMatcher.js';

const row = (name, quantity, unit, optional = false) => ({ name, quantity, unit, optional });

it('allocates stock to required rows first and preserves selection order and units', () => {
  const stock = indexPantry([row('Tomato', 0.2, 'kg'), row('Milk', 0.24, 'l')]);
  expect(shoppingShortfalls([
    row('Tamatar', 100, 'g', true), row('Tomato', 150, 'g'), row('Tomato', 2, 'piece'),
    row('Milk', 1, 'cup'), row('Milk', 1, 'tbsp'),
  ], stock)).toEqual([50, 0, 2, 0, 1]);
});

it('combines aliases and reserves required amounts before optional amounts', () => {
  const stock = indexPantry([row('Tomato', 0.1, 'kg'), row('Tamatar', 200, 'g')]);
  const recipe = { servings: 2, ingredients: [
    row('Tomato', 50, 'g', true), row('Tamatar', 100, 'g'), row('Tomato', 0.2, 'kg'),
  ] };
  expect(matchIngredients(recipe, stock)).toMatchObject({
    matchedCount: 1, readyToCook: true, matched: [{ required: 300 }], optional: [{ shortfall: 50 }],
  });
  expect(matchIngredients(recipe, stock, 4).missing[0].shortfall).toBe(300);
});

it('separates complete matches from partial coverage and converts cooking measures', () => {
  const stock = indexPantry([row('Milk', 0.225, 'l'), row('Milk', 1, 'tbsp'), row('Oil', 5, 'ml')]);
  const recipe = { servings: 1, ingredients: [row('Milk', 1, 'cup'), row('Oil', 2, 'tsp')] };
  expect(matchIngredients(recipe, stock)).toMatchObject({
    matchPercentage: 50, quantityCoverage: 75, missing: [{ status: 'insufficient', shortfall: 1 }],
  });
  expect(matchIngredients(recipe, new Map()).missingCount).toBe(2);
});

it('distinguishes incompatible units and different preparations', () => {
  const stock = indexPantry([row('Onion', 1, 'piece'), row('Chickpea', 300, 'g')]);
  const recipe = { servings: 1, ingredients: [row('Onion', 50, 'g'), row('Cooked Chickpea', 50, 'g')] };
  expect(matchIngredients(recipe, stock).missing.map(item => item.status))
    .toEqual(['incompatible_unit', 'missing']);
});
