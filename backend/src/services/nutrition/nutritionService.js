import { IngredientNutrition } from '../../models/IngredientNutrition.js';
import { normalizeIngredientName } from '../scan/ingredientNormalizationService.js';

export const nutritionKey = name => normalizeIngredientName(name).normalizedName.toLowerCase();

export async function lookupNutrition(names) {
  const keys = names.map(nutritionKey);
  const rows = await IngredientNutrition.find({ normalizedName: { $in: keys } }).select('-_id').lean();
  const byKey = new Map(rows.map(row => [row.normalizedName, row]));
  return names.map((name, i) => ({ requested: name, ingredient: byKey.get(keys[i]) ?? null }));
}

export async function listNutrition({ search, category, page, limit }) {
  const filter = {};
  if (category) filter.category = category;
  if (search) {
    const term = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [{ name: new RegExp(term, 'i') }, { normalizedName: nutritionKey(search) }];
  }
  const [ingredients, total] = await Promise.all([
    IngredientNutrition.find(filter).select('-_id').sort({ normalizedName: 1 })
      .skip((page - 1) * limit).limit(limit).lean(),
    IngredientNutrition.countDocuments(filter),
  ]);
  return { ingredients, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}
