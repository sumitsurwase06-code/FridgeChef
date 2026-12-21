import { expect, it } from 'vitest';
import { preferenceFilter, recommendation } from '../src/services/recipe/preferences.js';

const profile = { dietaryPreference: 'vegan', maximumCookingTime: 30, allergies: ['Gluten', 'nuts'],
  excludedIngredients: ['Chana'], preferredCuisines: ['Indian'], cookingExperience: 'beginner',
  preferHighProtein: true };
const recipe = { diet: 'vegan', totalMinutes: 30, cuisine: 'Indian', difficulty: 'beginner',
  allergens: [], ingredients: [{ name: 'Tofu', category: 'pulse' }] };

it('checks catalog allergens, normalized exclusions and diet even for optional ingredients', () => {
  const eligible = preferenceFilter(profile);
  expect(eligible(recipe)).toBe(true);
  expect(eligible({ ...recipe, diet: 'vegetarian' })).toBe(false);
  for (const name of ['Cooked Chickpea', 'Whole Wheat Flour', 'Almond', 'Peanut', 'Paneer']) {
    expect(eligible({ ...recipe, ingredients: [{ name, optional: true }] }), name).toBe(false);
  }
});

it('awards explainable bonuses only for applicable preferences and required protein sources', () => {
  const match = { readyToCook: true, matchPercentage: 100, quantityCoverage: 100 };
  expect(recommendation(recipe, match, profile)).toEqual({ score: 100,
    reasons: ['ready_to_cook', 'preferred_cuisine', 'within_skill_level', 'protein_source'] });
  expect(recommendation({ ...recipe, cuisine: 'Italian', difficulty: 'advanced',
    ingredients: [{ ...recipe.ingredients[0], optional: true }] }, match, profile).score).toBe(80);
});
