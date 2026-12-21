import { ingredients } from '../../data/recipes/ingredients.js';
import { normalizeIngredientName } from '../scan/ingredientNormalizationService.js';

function normalize(value) {
  const words = value.normalize('NFKC').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ');
  return normalizeIngredientName(words).normalizedName.toLowerCase();
}

const catalog = new Map([...ingredients].map(([name, spec]) => [normalize(name), spec]));
const families = {
  milk: ['dairy', 'milk', 'paneer', 'cheese', 'yogurt', 'whey', 'casein', 'ghee', 'butter', 'cream'],
  peanut: ['peanut', 'peanuts', 'groundnut', 'groundnuts', 'moongphali'],
  'tree nuts': ['tree nut', 'tree nuts', 'almond', 'cashew', 'walnut', 'pistachio', 'hazelnut', 'pecan', 'macadamia', 'brazil nut'],
  soy: ['soy', 'soya', 'soybean', 'soybeans', 'tofu', 'tempeh', 'edamame'],
  fish: ['fish', 'tuna', 'salmon', 'anchovy', 'cod'],
  shellfish: ['shellfish', 'shrimp', 'prawn', 'prawns', 'crab', 'lobster', 'oyster', 'mussel'],
  egg: ['egg', 'eggs', 'anda'],
  wheat: ['wheat', 'semolina', 'atta', 'maida'],
  sesame: ['sesame', 'tahini', 'til'],
};
const groups = new Map([
  ['nut', ['tree nuts', 'peanut']], ['nuts', ['tree nuts', 'peanut']],
  ['tree nut', ['tree nuts']], ['gluten', ['wheat', 'barley', 'rye']],
  ['seafood', ['shellfish', 'fish']], ['dairy', ['milk']], ['soya', ['soy']],
  ['groundnut', ['peanut']], ['groundnuts', ['peanut']], ['peanuts', ['peanut']],
  ['soybean', ['soy']], ['soybeans', ['soy']], ['til', ['sesame']],
]);

function contains(text, term) {
  return (' ' + text + ' ').includes(' ' + term + ' ');
}

function evidence(name, category) {
  const text = normalize(name);
  const spec = catalog.get(text);
  const searchable = text.replace(/\b(coconut|soy|almond|oat|rice|cashew) milk\b/g, '$1')
    .replace(/\b(peanut|almond|cashew|sunflower seed) butter\b/g, '$1');
  const terms = new Set([searchable, ...(spec?.allergens ?? []).map(normalize)]);
  // The catalog explicitly distinguishes plant products such as coconut milk.
  if (!spec) {
    for (const [family, names] of Object.entries(families)) {
      if (names.some(word => contains(searchable, word) || contains(searchable, word + 's'))) terms.add(family);
    }
  }
  const label = { dairy: 'milk', egg: 'egg', seafood: 'seafood', meat: 'meat' }[category];
  if (label) terms.add(label);
  return { name, text, terms };
}

function conflicts(item, term) {
  // The profile distinguishes whole olives from oil. Unqualified onion may be raw.
  if (term === 'olives' && contains(item.text, 'olive') && !contains(item.text, 'oil')) return true;
  if (term === 'raw onion' && contains(item.text, 'onion') && !contains(item.text, 'cooked')) return true;
  const targets = [term, ...(groups.get(term) ?? [])];
  return targets.some(target => item.text === target || [...item.terms].some(value => contains(value, target)));
}

export function restrictionCheck(profile) {
  if (!profile) return () => ({ status: 'no_profile', conflicts: [] });
  const rules = [];
  for (const [type, entries] of [['allergy', profile.allergies], ['excluded_ingredient', profile.excludedIngredients]]) {
    const terms = entries.flatMap(entry => entry.split(/[,;/|]/)).map(normalize).filter(Boolean);
    for (const term of new Set(terms)) rules.push({ type, term });
  }
  const diet = profile.dietaryPreference;
  const prohibited = diet === 'vegan' ? ['milk', 'honey'] : [];
  if (diet === 'vegan' || diet === 'vegetarian') {
    prohibited.push('egg', 'meat', 'seafood', 'chicken', 'beef', 'pork', 'mutton', 'gelatin');
  }
  return recipe => {
    const findings = [];
    if (prohibited.length && recipe.diet !== diet && recipe.diet !== 'vegan') {
      findings.push({ type: 'diet', source: 'recipe', name: recipe.diet });
    }
    function inspect(item, source, optional = false) {
      const detail = { source, name: item.name, optional };
      if (prohibited.some(term => conflicts(item, term))) findings.push({ type: 'diet', ...detail });
      for (const rule of rules) {
        if (conflicts(item, rule.term)) findings.push({ ...rule, ...detail });
      }
    }
    for (const label of recipe.allergens) inspect(evidence(label), 'allergen');
    for (const row of recipe.ingredients) inspect(evidence(row.name, row.category), 'ingredient', row.optional);
    return { status: findings.length ? 'conflict' : 'no_known_conflict', conflicts: findings };
  };
}
