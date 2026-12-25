import { directory } from '../ingredientDirectory.js';
import { ingredients } from '../../data/recipes/ingredients.js';
import { normalizeIngredientName } from '../scan/ingredientNormalizationService.js';
import { clean, matchIngredients, shoppingShortfalls } from './ingredientMatcher.js';
import { restrictionCheck } from './restrictions.js';

// Equal-quantity starting points only within the listed measures. Never infer piece weights.
const mass = ['g', 'kg'];
const volume = ['ml', 'l', 'cup', 'tbsp', 'tsp'];
const solids = [...mass, 'cup'];
export const rules = [
  [['Paneer', 'Tofu'], mass, 'Use firm, drained tofu or paneer. Crumble or cube to match the recipe.'],
  [['Milk', 'Coconut Milk'], volume, 'For curries or porridge, use unsweetened milk. Richness and flavour will change.'],
  [['Cream', 'Coconut Milk'], volume, 'For sauces, use full-fat coconut milk or cream. This swap is unsuitable for whipping.'],
  [['Oil', 'Olive Oil'], volume, 'For dressings or gentle sautéing. Olive oil adds a stronger flavour.'],
  [['Butter', 'Ghee'], [...mass, ...volume], 'For sautéing only. Ghee has less water and a richer flavour.'],
  [['Lemon', 'Lime'], ['piece', ...volume], 'For juice or zest, add gradually and taste for acidity.'],
  [['Rice', 'Basmati Rice'], solids, 'Use dry grains. Adjust water and cooking time to the variety.'],
  [['Cooked Rice', 'Cooked Quinoa'], solids, 'Use already cooked grains for bowls or salads.'],
  [['Cooked Chickpea', 'Cooked White Bean', 'Cooked Kidney Bean', 'Cooked Black Bean'], solids,
    'Use cooked, drained beans in salads, soups or bowls. Texture will vary.'],
  [['Potato', 'Sweet Potato'], mass, 'For roasting or mashing. Sweet potato is sweeter and may soften sooner.'],
  [['Broccoli', 'Cauliflower'], solids, 'Cut into similar-sized florets. Check tenderness during cooking.'],
  [['Coriander', 'Parsley'], [...mass, 'cup', 'tbsp', 'tsp'], 'Use fresh leaves as a garnish. The flavour will differ.'],
  [['Pasta', 'Spaghetti'], mass, 'Match dry weights and follow the cooking time on the packet.'],
  [['Cheddar', 'Mozzarella'], mass, 'For melted toppings. Mozzarella is milder and stretches more.'],
  [['Honey', 'Maple Syrup'], volume, 'For dressings or toppings. Adjust sweetness to taste.'],
  [['Corn Tortilla', 'Flour Tortilla'], ['piece'], 'Choose similar-sized tortillas for wraps or tacos.'],
];

export function substitutions(rows, inventory, profile) {
  const check = restrictionCheck(profile);
  const shortfalls = shoppingShortfalls(rows, inventory);
  return rows.map((row, index) => {
    const original = normalizeIngredientName(row.name).normalizedName;
    const quantity = shortfalls[index] || row.quantity;
    const options = [];
    for (const [names, units, note] of rules) {
      if (!names.includes(original) || !units.includes(row.unit)) continue;
      for (const name of names) {
        if (name === original || directory()?.entries.get(original)?.disabled.includes(name)) continue;
        const { category, allergens = [], diet = 'vegan' } = ingredients.get(name);
        const candidate = { name, category, unit: row.unit, quantity };
        const recipe = { servings: 1, ingredients: [candidate], allergens, diet };
        if (check(recipe).status === 'conflict') continue;
        const match = matchIngredients(recipe, inventory);
        const missing = match.missing[0]?.shortfall ?? 0;
        options.push({ name, allergens, note, quantity, available: clean(quantity - missing), missing });
      }
    }
    options.sort((a, b) => a.missing - b.missing);
    return { index, shortfall: shortfalls[index], options };
  });
}
