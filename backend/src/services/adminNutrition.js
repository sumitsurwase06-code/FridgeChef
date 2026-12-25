import { URL } from 'node:url';
import { z } from 'zod';
import { IngredientNutrition } from '../models/IngredientNutrition.js';
import { AppError } from '../utils/AppError.js';
import { catalog } from './adminIngredients.js';
import { weightFor } from './nutrition/calculator.js';
import { nutritionKey } from './nutrition/nutritionService.js';

const grams = z.number().min(0).max(100);
const portion = z.number().positive().max(100000).nullable();
export const nutritionChange = z.strictObject({
  name: z.string().trim().min(1).max(80),
  revision: z.number().int().nonnegative().nullable(),
  per100g: z.strictObject({
    caloriesKcal: z.number().min(0).max(1000),
    proteinG: grams, carbsG: grams, fatG: grams,
    fiberG: grams.nullable(), sodiumMg: z.number().min(0).max(100000).nullable(),
  }).refine(v => v.proteinG + v.carbsG + v.fatG <= 101, 'Combined macros exceed 100 g plus rounding tolerance.'),
  weights: z.strictObject({ piece: portion, cup: portion }),
  source: z.strictObject({
    food: z.string().trim().min(1).max(500),
    match: z.enum(['reference', 'proxy', 'product']),
    url: z.string().trim().max(2048).url().refine(value => {
      let parsed;
      try { parsed = new URL(value); } catch { return false; }
      return value.startsWith('https://') && parsed && !parsed.username && !parsed.password;
    }, 'Enter an HTTPS source without credentials.'),
  }),
});

export async function nutritionDirectory() {
  const rows = await IngredientNutrition.find().select('-_id').lean();
  const records = new Map(rows.map(row => [row.normalizedName, row]));
  return catalog().items.map(({ name, category }) => {
    const record = records.get(nutritionKey(name));
    const fallback = unit => weightFor({ name, quantity: 1, unit })?.grams ?? null;
    return { name, category, record: record ?? null, defaults: { piece: fallback('piece'), cup: fallback('cup') } };
  });
}

export async function saveNutrition({ name, revision, source, per100g, weights }) {
  const item = catalog().items.find(row => row.name === name);
  if (!item) throw new AppError('Select a directory ingredient.', 404, 'INGREDIENT_NOT_FOUND');
  const normalizedName = nutritionKey(name);
  const id = source.url.match(/^https:\/\/fdc\.nal\.usda\.gov\/food-details\/(\d{1,10})\/nutrients/);
  const fields = { name, category: item.category, normalizedName, per100g, weights,
    source: { ...source, fdcId: id ? Number(id[1]) : null } };
  if (revision === null) {
    try {
      return await IngredientNutrition.create({ ...fields, revision: 1 });
    } catch (error) {
      if (error.code !== 11000) throw error;
    }
  } else {
    const filter = revision ? { revision } : { $or: [{ revision: 0 }, { revision: { $exists: false } }] };
    const updated = await IngredientNutrition.findOneAndUpdate({ normalizedName, ...filter },
      { $set: fields, $inc: { revision: 1 } }, { returnDocument: 'after', runValidators: true });
    if (updated) return updated;
  }
  throw new AppError('Nutrition data changed. Reload and review the latest values.', 409, 'NUTRITION_CONFLICT');
}
