import { reference } from '../../data/nutrition/reference.js';
import { ingredients } from '../../data/recipes/ingredients.js';
import { IngredientNutrition } from '../../models/IngredientNutrition.js';
import { nutritionKey } from './nutritionService.js';

const proxies = new Set([
  'Basmati Rice', 'Moong Dal', 'Red Lentil', 'Urad Dal', 'Chana Dal', 'Ghee', 'Mustard Seed',
  'Chili Flakes', 'Oil', 'Tamarind Paste', 'Pav', 'Wheat Noodles', 'Spaghetti', 'Vegetable Stock',
]);

export async function nutritionDocuments() {
  const seen = new Set();
  const documents = reference.map(([name, id, food, caloriesKcal, proteinG, carbsG, fatG, fiberG, sodiumMg]) => {
    const normalizedName = nutritionKey(name);
    if (!ingredients.has(name) || seen.has(normalizedName)) throw new Error('Unexpected nutrition key: ' + name);
    seen.add(normalizedName);
    const fdcId = typeof id === 'number' ? id : null;
    const url = fdcId ? 'https://fdc.nal.usda.gov/food-details/' + fdcId + '/nutrients' : id;
    const match = proxies.has(name) ? 'proxy' : fdcId || url.includes('mealstack.io/') ? 'reference' : 'product';
    const document = new IngredientNutrition({
      name, normalizedName, category: ingredients.get(name).category,
      per100g: { caloriesKcal, proteinG, carbsG, fatG, fiberG, sodiumMg },
      source: { food, fdcId, url, match },
    });
    return document;
  });
  if (seen.size !== ingredients.size) throw new Error('Incomplete nutrition reference');
  await Promise.all(documents.map(doc => doc.validate()));
  return documents;
}

export async function seedNutrition() {
  const docs = await nutritionDocuments();
  await IngredientNutrition.init();
  const result = await IngredientNutrition.bulkWrite(docs.map(doc => ({
    updateOne: {
      filter: { normalizedName: doc.normalizedName },
      update: { $setOnInsert: doc.toObject() },
      upsert: true,
    },
  })));
  return { total: docs.length, inserted: result.upsertedCount, skipped: docs.length - result.upsertedCount };
}
