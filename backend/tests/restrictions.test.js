import { expect, it } from 'vitest';
import { restrictionCheck } from '../src/services/recipe/restrictions.js';
import { buildCatalog } from '../src/data/recipes/catalog.js';

const check = (allergies, dietaryPreference = 'omnivore') =>
  restrictionCheck({ allergies, dietaryPreference, excludedIngredients: [] });
const recipe = name => ({ diet: 'vegan', ingredients: [{ name, optional: true }], allergens: [] });

it.each([
  ['nuts', 'Roasted groundnuts'], ['tree-nuts', 'Almond'], ['gluten', 'Pasta'],
  ['dairy', 'Dahi'], ['soy', 'Tofu'], ['sesame', 'Tahini'], ['seafood', 'Prawns'],
  ['milk / egg', 'Hard-boiled eggs'], ['peanut', 'Peanut-butter'], ['milk', 'Whey powder'],
])('checks %s against optional %s', (term, name) => {
  expect(check([term])(recipe(name))).toMatchObject({
    status: 'conflict', conflicts: [{ source: 'ingredient', optional: true, type: 'allergy', name }],
  });
});

it('respects word boundaries and plant ingredients', () => {
  for (const name of ['Eggplant', 'Coconut Milk', 'Peanut Butter', 'Oat Milk']) {
    expect(check(['milk', 'egg', 'tree nuts'], 'vegan')(recipe(name)).status).toBe('no_known_conflict');
  }
});

it('uses contradictory labels and categories even on a vegan recipe', () => {
  const result = check([], 'vegan')({ diet: 'vegan', allergens: ['Milk'],
    ingredients: [{ name: 'Mystery stock', category: 'meat' }] });
  expect(result.conflicts.map(item => item.source)).toEqual(['allergen', 'ingredient']);
});

it('respects every declared allergen in the seeded catalog', () => {
  for (const entry of buildCatalog()) {
    for (const label of entry.allergens) {
      expect(check([label])(entry).status, entry.title).toBe('conflict');
    }
  }
});
