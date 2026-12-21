import breakfast from './indian-breakfast.js';
import mains from './indian-mains.js';
import bowls from './rice-and-bowls.js';
import continental from './italian-and-continental.js';
import wok from './wok-and-mexican.js';
import snacks from './salads-snacks-and-sweets.js';
import { ingredients } from './ingredients.js';
import { slugFromTitle } from '../../constants/recipeConstants.js';
import { normalizeIngredientName } from '../../services/scan/ingredientNormalizationService.js';
import { createRecipeSchema } from '../../validators/recipeValidator.js';

// Each ingredient tuple contains a canonical name, measured quantity and unit.
// Diet and allergen metadata apply to the specified ingredients, including packaged products.
function expand({ ingredients: rows, ...recipe }) {
  const allergens = new Set();
  const diets = new Set();
  const names = new Set();
  const items = rows.map(([name, quantity, unit]) => {
    const spec = ingredients.get(name);
    if (!spec || normalizeIngredientName(name).normalizedName !== name || names.has(name)) {
      throw new Error(recipe.title + ' has an unknown, noncanonical or repeated ingredient: ' + name);
    }
    names.add(name);
    for (const label of spec.allergens ?? []) allergens.add(label);
    diets.add(spec.diet ?? 'vegan');
    return { name, quantity, unit, category: spec.category, notes: spec.notes ?? '' };
  });
  const diet = diets.has('omnivore') ? 'omnivore' : diets.has('vegetarian') ? 'vegetarian' : 'vegan';
  return createRecipeSchema.parse({
    ...recipe, slug: slugFromTitle(recipe.title), ingredients: items,
    allergens: [...allergens].sort(), diet, status: 'published',
  });
}

export function buildCatalog() {
  const recipes = [breakfast, mains, bowls, continental, wok, snacks].flat().map(expand);
  if (new Set(recipes.map(recipe => recipe.slug)).size !== recipes.length) {
    throw new Error('Recipe catalog slugs must be unique.');
  }
  return recipes;
}
