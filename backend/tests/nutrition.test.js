import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { User } from '../src/models/User.js';
import { IngredientNutrition } from '../src/models/IngredientNutrition.js';
import { nutritionDocuments, seedNutrition } from '../src/services/nutrition/seedNutrition.js';
import { nutritionKey } from '../src/services/nutrition/nutritionService.js';
import { buildCatalog } from '../src/data/recipes/catalog.js';
import { ingredients } from '../src/data/recipes/ingredients.js';
import { signAccessToken } from '../src/services/auth/tokenService.js';

const app = createApp({ isTest: true });
const base = '/api/v1/nutrition';

it('covers every recipe ingredient with a unique, sourced per-100-g reference', async () => {
  const rows = await nutritionDocuments();
  const byName = new Map(rows.map(row => [row.normalizedName, row]));
  expect(byName.size).toBe(ingredients.size);
  for (const recipe of buildCatalog()) {
    for (const row of recipe.ingredients) expect(byName.has(nutritionKey(row.name)), row.name).toBe(true);
  }
  expect(byName.get('rice').per100g.caloriesKcal).toBe(365);
  expect(byName.get('cooked rice').per100g.caloriesKcal).toBe(130);
  expect(byName.get('paneer').per100g.sodiumMg).toBeNull();
  expect(byName.get('water').per100g.caloriesKcal).toBe(0);
  expect(byName.get('basmati rice').source.match).toBe('proxy');
  expect(byName.get('tomato').source.fdcId).toBe(170457);
});

it('rejects out-of-range nutrient values', async () => {
  const [row] = await nutritionDocuments();
  row.per100g.fatG = -1;
  row.per100g.proteinG = 101;
  await expect(row.validate()).rejects.toThrow(/fatG/);
});

it('requires a signed-in account', async () => {
  await request(app).get(base + '/ingredients').expect(401);
  await request(app).post(base + '/lookup').expect(401);
});

describe.runIf(process.env.NUTRITION_MONGO_TEST === '1')('Nutrition database', () => {
  const dbName = 'fridgechef_nutrition_test_' + new mongoose.Types.ObjectId();
  let token;
  const list = query => request(app).get(base + '/ingredients').query(query).set('Authorization', token);
  const lookup = names => request(app).post(base + '/lookup').set('Authorization', token).send({ names });

  beforeAll(async () => {
    await mongoose.connect('mongodb://127.0.0.1:27017/' + dbName, { serverSelectionTimeoutMS: 5000 });
    const user = await User.create({ fullName: 'Test Cook', email: 'cook@example.com', passwordHash: 'unused' });
    token = 'Bearer ' + signAccessToken({ id: user.id, role: user.role }).token;
    expect((await seedNutrition()).inserted).toBe(ingredients.size);
  }, 15000);
  afterAll(async () => {
    try {
      if (mongoose.connection.name === dbName && mongoose.connection.readyState === 1) {
        await mongoose.connection.dropDatabase();
      }
    } finally {
      await mongoose.disconnect();
    }
  });

  it('preserves existing records on reruns', async () => {
    await IngredientNutrition.updateOne({ name: 'Mint' }, { $set: { 'source.food': 'Custom mint' } });
    expect(await seedNutrition()).toEqual({ total: ingredients.size, skipped: ingredients.size, inserted: 0 });
    expect((await IngredientNutrition.findOne({ name: 'Mint' })).source.food).toBe('Custom mint');
  });

  it('supports aliases and pagination and treats search as literal text', async () => {
    const data = (await list({ search: 'pyaz', category: 'vegetable' }).expect(200)).body.data;
    expect(data.ingredients[0].name).toBe('Onion');
    expect(data.ingredients[0]._id).toBeUndefined();
    expect((await list({ search: '.*' })).body.data.pagination.total).toBe(0);
    expect((await list({ page: 2, limit: 100 })).body.data.ingredients).toHaveLength(ingredients.size - 100);
    await list({ limit: 101 }).expect(400);
    await lookup([]).expect(400);
    await lookup(['   ']).expect(400);
  });

  it('preserves order and duplicate aliases and distinguishes missing data from zero', async () => {
    const results = (await lookup(['Tomato', 'tamatar', 'unknown', 'Water', 'cooked chana']).expect(200)).body.data.results;
    expect(results[0].ingredient).toEqual(results[1].ingredient);
    expect(results[2].ingredient).toBeNull();
    expect(results[3].ingredient.per100g.caloriesKcal).toBe(0);
    expect(results[4].ingredient.name).toBe('Cooked Chickpea');
  });
});
