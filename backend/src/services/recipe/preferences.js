import { COOKING_EXPERIENCES } from '../../models/UserPreference.js';
import { normalizeIngredientName } from '../scan/ingredientNormalizationService.js';
import { restrictionCheck } from './restrictions.js';

const normalize = name => normalizeIngredientName(name).normalizedName.toLowerCase();

export function preferenceFilter(profile) {
  if (!profile) return () => true;
  const check = restrictionCheck(profile);
  return recipe => recipe.totalMinutes <= profile.maximumCookingTime && check(recipe).status !== 'conflict';
}

export function recommendation(recipe, match, profile) {
  const reasons = [];
  let score = match.matchPercentage * 0.7 + match.quantityCoverage * 0.1;
  if (match.readyToCook) reasons.push('ready_to_cook');
  if (profile?.preferredCuisines.includes(recipe.cuisine)) {
    score += 10;
    reasons.push('preferred_cuisine');
  }
  if (profile && COOKING_EXPERIENCES.indexOf(recipe.difficulty) <=
      COOKING_EXPERIENCES.indexOf(profile.cookingExperience)) {
    score += 5;
    reasons.push('within_skill_level');
  }
  if (profile?.preferHighProtein && recipe.ingredients.some(row => !row.optional &&
    (['pulse', 'meat', 'egg', 'seafood'].includes(row.category) || normalize(row.name) === 'paneer'))) {
    score += 5;
    reasons.push('protein_source');
  }
  return { score: Number(score.toFixed(2)), reasons };
}

