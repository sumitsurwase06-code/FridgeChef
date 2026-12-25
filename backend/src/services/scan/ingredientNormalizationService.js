import { directory } from '../ingredientDirectory.js';
export const INGREDIENT_ALIASES = new Map([
  ['tomatoes', 'Tomato'],
  ['tomato', 'Tomato'],
  ['tamatar', 'Tomato'],
  ['onions', 'Onion'],
  ['onion', 'Onion'],
  ['pyaz', 'Onion'],
  ['pyaaz', 'Onion'],
  ['potatoes', 'Potato'],
  ['potato', 'Potato'],
  ['aloo', 'Potato'],
  ['alu', 'Potato'],
  ['eggs', 'Egg'],
  ['egg', 'Egg'],
  ['anda', 'Egg'],
  ['ande', 'Egg'],
  ['bell pepper', 'Capsicum'],
  ['bell peppers', 'Capsicum'],
  ['capsicums', 'Capsicum'],
  ['shimla mirch', 'Capsicum'],
  ['garbanzo beans', 'Chickpea'],
  ['garbanzo bean', 'Chickpea'],
  ['chickpeas', 'Chickpea'],
  ['chana', 'Chickpea'],
  ['chole', 'Chickpea'],
  ['palak', 'Spinach'],
  ['spinach leaves', 'Spinach'],
  ['dahi', 'Yogurt'],
  ['curd', 'Yogurt'],
  ['yogurt', 'Yogurt'],
  ['yoghurt', 'Yogurt'],
  ['paneer', 'Paneer'],
  ['cottage cheese', 'Paneer'],
  ['haldi', 'Turmeric'],
  ['jeera', 'Cumin'],
  ['dhania', 'Coriander'],
  ['cilantro', 'Coriander'],
  ['adrak', 'Ginger'],
  ['lahsun', 'Garlic'],
  ['garlic cloves', 'Garlic'],
  ['mirchi', 'Chili'],
  ['green chilies', 'Green Chili'],
  ['green chillies', 'Green Chili'],
  ['hari mirch', 'Green Chili'],
  ['matar', 'Green Peas'],
  ['peas', 'Green Peas'],
  ['bhindi', 'Okra'],
  ['ladyfinger', 'Okra'],
  ['baingan', 'Eggplant'],
  ['brinjal', 'Eggplant'],
  ['gobhi', 'Cauliflower'],
  ['gobi', 'Cauliflower'],
  ['carrots', 'Carrot'],
  ['gajar', 'Carrot'],
  ['lemons', 'Lemon'],
  ['nimbu', 'Lemon'],
  ['apples', 'Apple'],
  ['bananas', 'Banana'],
  ['chilies', 'Chili'],
  ['chillies', 'Chili'],
  ['green chilli', 'Green Chili'],
  ['chilli powder', 'Chili Powder'],
  ['red chilli powder', 'Chili Powder'],
  ['besan', 'Chickpea Flour'],
  ['gram flour', 'Chickpea Flour'],
  ['atta', 'Whole Wheat Flour'],
  ['wholemeal flour', 'Whole Wheat Flour'],
  ['sooji', 'Semolina'],
  ['suji', 'Semolina'],
  ['rava', 'Semolina'],
  ['flattened rice', 'Poha'],
  ['masoor dal', 'Red Lentil'],
  ['red lentils', 'Red Lentil'],
  ['rajma', 'Kidney Bean'],
  ['kidney beans', 'Kidney Bean'],
  ['cooked kidney beans', 'Cooked Kidney Bean'],
  ['cooked rajma', 'Cooked Kidney Bean'],
  ['cooked chickpeas', 'Cooked Chickpea'],
  ['cooked chana', 'Cooked Chickpea'],
  ['cooked lentils', 'Cooked Lentil'],
  ['cooked black beans', 'Cooked Black Bean'],
  ['cooked white beans', 'Cooked White Bean'],
  ['boiled potatoes', 'Cooked Potato'],
  ['boiled potato', 'Cooked Potato'],
  ['cooked potatoes', 'Cooked Potato'],
  ['hard-boiled eggs', 'Hard Boiled Egg'],
  ['hard boiled eggs', 'Hard Boiled Egg'],
  ['cooked prawns', 'Cooked Shrimp'],
  ['garlic clove', 'Garlic'],
  ['cumin seeds', 'Cumin'],
  ['mustard seeds', 'Mustard Seed'],
  ['sesame seeds', 'Sesame Seed'],
  ['spring onions', 'Spring Onion'],
  ['scallions', 'Spring Onion'],
  ['green onions', 'Spring Onion'],
  ['green beans', 'Green Bean'],
  ['mushrooms', 'Mushroom'],
  ['cucumbers', 'Cucumber'],
  ['sweet potatoes', 'Sweet Potato'],
  ['peanuts', 'Peanut'],
  ['groundnuts', 'Peanut'],
  ['almonds', 'Almond'],
  ['cashews', 'Cashew'],
  ['walnuts', 'Walnut'],
  ['strawberries', 'Strawberry'],
  ['dates', 'Date'],
  ['raisins', 'Raisin'],
  ['limes', 'Lime'],
  ['avocados', 'Avocado'],
  ['mangoes', 'Mango'],
  ['pudina', 'Mint'],
  ['coriander leaves', 'Coriander'],
  ['dhaniya powder', 'Coriander Powder'],
  ['rai', 'Mustard Seed'],
  ['gud', 'Jaggery'],
  ['doodh', 'Milk'],
  ['rice noodles', 'Rice Noodles'],
  ['rolled oats', 'Oats'],
]);

function toTitleCase(value) {
  return value
    .split(' ')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

/**
 * Normalizes whitespace and maps common English plurals and Indian kitchen aliases
 * to canonical ingredient names without merging distinct varieties.
 * @param {string} rawName
 * @returns {{ name: string, normalizedName: string }}
 */
export function normalizeIngredientName(rawName) {
  const cleaned = String(rawName || '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) {
    return { name: '', normalizedName: '' };
  }

  const lower = cleaned.toLowerCase();
  const mapped = directory()?.aliases.get(lower) ?? INGREDIENT_ALIASES.get(lower);

  if (mapped) {
    return {
      name: toTitleCase(cleaned),
      normalizedName: mapped,
    };
  }

  const canonical = toTitleCase(cleaned);
  return {
    name: canonical,
    normalizedName: canonical,
  };
}

/**
 * Deduplicates ingredient detections by normalizedName (case-insensitive)
 * while preserving the most confident detection and avoiding invalid quantity summing.
 * @param {Array<{ name: string, category: string, quantity: number | null, unit: string | null, certainty?: string }>} items
 */
export function normalizeIngredientList(items = []) {
  const byNormalized = new Map();

  for (const item of items) {
    const { name, normalizedName } = normalizeIngredientName(item.name);
    if (!normalizedName) continue;

    const key = normalizedName.toLowerCase();
    const existing = byNormalized.get(key);

    const candidate = {
      ...item,
      category: directory()?.entries.get(normalizedName)?.category ?? item.category,
      name,
      normalizedName,
    };

    if (!existing) {
      byNormalized.set(key, candidate);
      continue;
    }

    // Prefer 'likely' over 'uncertain', or an entry with a known quantity
    const existingScore =
      (existing.certainty === 'likely' ? 2 : 0) +
      (existing.quantity !== null ? 1 : 0);
    const candidateScore =
      (candidate.certainty === 'likely' ? 2 : 0) +
      (candidate.quantity !== null ? 1 : 0);

    if (candidateScore > existingScore) {
      byNormalized.set(key, candidate);
    }
  }

  return Array.from(byNormalized.values());
}
