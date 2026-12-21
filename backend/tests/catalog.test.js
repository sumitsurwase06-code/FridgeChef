import { describe, expect, it } from 'vitest';
import { buildCatalog } from '../src/data/recipes/catalog.js';
import { ingredients } from '../src/data/recipes/ingredients.js';
import { validateCatalog } from '../src/services/recipe/seedCatalog.js';
import { normalizeIngredientName } from '../src/services/scan/ingredientNormalizationService.js';
import { CUISINE_OPTIONS } from '../src/models/UserPreference.js';
import { createRecipeSchema, updateRecipeSchema } from '../src/validators/recipeValidator.js';

const catalog = buildCatalog();
const find = slug => catalog.find(recipe => recipe.slug === slug);

describe('Built-in recipe catalog', () => {
  it('validates every recipe and preserves the canonical pantry names', async () => {
    const docs = await validateCatalog();
    expect(docs.length).toBeGreaterThanOrEqual(100);
    const names = new Set();
    const combinations = new Set();
    for (const recipe of docs) {
      expect(recipe.totalMinutes).toBe(recipe.prepMinutes + recipe.cookMinutes);
      expect(recipe.status).toBe('published');
      expect(recipe.steps.length).toBeGreaterThanOrEqual(2);
      expect(recipe.summary.length).toBeGreaterThan(0);
      for (const row of recipe.ingredients) {
        expect(row.normalizedName).toBe(row.name);
        expect(row.category).toBe(ingredients.get(row.name).category);
        names.add(row.name);
      }
      combinations.add(recipe.ingredients.map(i => i.name).sort().join('|'));
    }
    expect(combinations.size).toBe(docs.length);
    expect(names.size).toBe(ingredients.size);
    expect(new Set(docs.map(r => r.cuisine))).toEqual(new Set(CUISINE_OPTIONS));
  });

  it('covers the public previews and distinguishes diet and allergen labels', () => {
    for (const slug of ['paneer-bhurji', 'masala-omelette', 'vegetable-sandwich',
      'vegetable-pulao', 'creamy-pasta', 'garlic-butter-rice']) expect(find(slug)).toBeDefined();
    expect(find('paneer-bhurji')).toMatchObject({ diet: 'vegetarian', allergens: ['Milk'] });
    expect(find('masala-omelette')).toMatchObject({ diet: 'omnivore', allergens: ['Egg'] });
    expect(find('vegetable-pulao').diet).toBe('vegan');
    expect(find('peanut-rice-noodles').allergens).toEqual(['Peanut', 'Soy', 'Wheat']);
    expect(find('coconut-shrimp-masala').allergens).toContain('Shellfish');
    for (const recipe of catalog.filter(r => r.diet === 'vegan')) {
      expect(recipe.ingredients.some(row =>
        ['meat', 'seafood', 'egg', 'dairy'].includes(row.category) || row.name === 'Honey')).toBe(false);
    }
  });

  it('does not accept catalog identity from API clients', () => {
    expect(createRecipeSchema.safeParse({ ...catalog[0], source: 'catalog' }).success).toBe(false);
    expect(updateRecipeSchema.safeParse({ catalogKey: 'reserved' }).success).toBe(false);
  });

  it.each([
    [' BESAN ', 'Chickpea Flour'], ['green   chillies', 'Green Chili'],
    ['scallions', 'Spring Onion'], ['cooked chana', 'Cooked Chickpea'],
    ['chana', 'Chickpea'], ['boiled potato', 'Cooked Potato'], ['aloo', 'Potato'],
    ['cooked rice', 'Cooked Rice'], ['rice', 'Rice'], ['dahi', 'Yogurt'],
  ])('normalizes %s without conflating raw and prepared food', (input, expected) => {
    expect(normalizeIngredientName(input).normalizedName).toBe(expected);
  });
});
