import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { NutritionGoal } from '../src/models/NutritionGoal.js';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { User } from '../src/models/User.js';
import { UserPreference } from '../src/models/UserPreference.js';
import { fitServing } from '../src/services/nutrition/insights.js';
import { reportRange } from '../src/services/nutrition/reports.js';
import { IngredientNutrition } from '../src/models/IngredientNutrition.js';
import { Recipe } from '../src/models/Recipe.js';
import { calculateNutrition, weightFor } from '../src/services/nutrition/calculator.js';
import { nutritionDocuments, seedNutrition } from '../src/services/nutrition/seedNutrition.js';
import { nutritionKey } from '../src/services/nutrition/nutritionService.js';
import { buildCatalog } from '../src/data/recipes/catalog.js';
import { ingredients } from '../src/data/recipes/ingredients.js';
import { signAccessToken } from '../src/services/auth/tokenService.js';

const app = createApp({ isTest: true });
const base = '/api/v1/nutrition';

it('bounds calendar reports across years, Sundays and short months', () => {
  expect(reportRange('2025-12-29', 'week')).toEqual({ end: '2026-01-04', days: 7 });
  expect(reportRange('2026-01-04', 'week')).toEqual({ end: '2026-01-04', days: 7 });
  expect(reportRange('2026-02-12', 'month')).toEqual({ end: '2026-02-28', days: 28 });
  expect(reportRange('2026-12-31', 'month')).toEqual({ end: '2026-12-31', days: 31 });
});

it('never treats sodium as a shortfall or accepts missing or excessive tracked nutrients', () => {
  const protein = { key: 'proteinG', remaining: 20, target: 50 };
  const salt = { key: 'sodiumMg', remaining: 100, target: 2000 };
  const portion = { proteinG: 12, sodiumMg: 80 };
  expect(fitServing(portion, [salt])).toBeNull();
  expect(fitServing(portion, [protein, salt])).toMatchObject({ key: 'proteinG', amount: 12 });
  for (const sodiumMg of [null, 101]) expect(fitServing({ ...portion, sodiumMg }, [protein, salt])).toBeNull();
  expect(fitServing(portion, [protein, { ...salt, remaining: -10 }])).toBeNull();
});

it('converts ingredient-specific household portions without guessing missing measures', () => {
  for (const [name, quantity, unit, grams] of [
    ['Rice', 1, 'cup', 185], ['Cooked Rice', 1, 'cup', 158], ['Tamatar', 2, 'piece', 246],
    ['Water', 0.5, 'l', 500], ['Oil', 1, 'tbsp', 13.6], ['Salt', 0.5, 'tsp', 3],
    ['Milk', 120, 'ml', 122], ['Eggplant', 6, 'piece', 300], ['Paneer', 0.2, 'kg', 200],
  ]) expect(weightFor({ name, quantity, unit }).grams).toBeCloseTo(grams);
  expect(weightFor({ name: 'Paneer', quantity: 1, unit: 'piece' })).toBeNull();
});

it('provides calories and macros for every built-in recipe without mutating ingredients', async () => {
  const refs = new Map((await nutritionDocuments()).map(row => [row.normalizedName, row]));
  for (const recipe of buildCatalog()) {
    const original = JSON.stringify(recipe.ingredients);
    const result = calculateNutrition(recipe.ingredients, refs, recipe.servings);
    const { protein, carbs, fat } = result.macroPercentages;
    expect(protein + carbs + fat, recipe.title).toBeCloseTo(100);
    expect(result.ingredients.filter(row => row.issue), recipe.title).toEqual([]);
    for (const key of ['caloriesKcal', 'proteinG', 'carbsG', 'fatG']) {
      expect(result.totals[key], recipe.title).toBeGreaterThanOrEqual(0);
      expect(result.perServing[key], recipe.title).toBeCloseTo(result.totals[key] / recipe.servings, 2);
    }
    expect(JSON.stringify(recipe.ingredients)).toBe(original);
  }
});

it('uses unrounded values for servings and distinguishes missing data from zero', async () => {
  const refs = new Map((await nutritionDocuments()).map(row => [row.normalizedName, row]));
  const calculate = (name, quantity) => calculateNutrition([{ name, quantity, unit: 'g' }], refs, 2);
  const tiny = calculate('Tomato', 0.004);
  expect(tiny.totals.caloriesKcal).toBe(0.001);
  expect(tiny.perServing.caloriesKcal).toBe(0);
  expect(tiny.ingredients[0].perServing.caloriesKcal).toBe(0);
  expect(calculate('Paneer', 100).perServing.sodiumMg).toBeNull();
  expect(calculate('Unknown', 10).macroPercentages).toBeNull();
  expect(calculate('Water', 100).macroPercentages).toBeNull();
  expect(calculate('Water', 100).perServing.caloriesKcal).toBe(0);
  expect(calculate('Oil', 100).macroPercentages).toEqual({ protein: 0, carbs: 0, fat: 100 });
});

it('rounds only after summing and keeps unknown nutrients separate from zero', async () => {
  const refs = new Map((await nutritionDocuments()).map(row => [row.normalizedName, row]));
  const tiny = { name: 'Tomato', quantity: 0.001, unit: 'g' };
  expect(calculateNutrition([tiny, tiny, tiny], refs).totals.caloriesKcal).toBe(0.001);
  const result = calculateNutrition([{ name: 'Paneer', quantity: 100, unit: 'g' }], refs);
  expect(result.totals).toEqual({ caloriesKcal: 265, proteinG: 18, carbsG: 1.2, fatG: 20, sodiumMg: null, fiberG: null });
});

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
  for (const method of ['post', 'get']) await request(app)[method](base + '/intake').expect(401);
  for (const method of ['patch', 'delete']) {
    await request(app)[method](base + '/intake/' + new mongoose.Types.ObjectId()).expect(401);
  }
  for (const method of ['get', 'put', 'delete']) await request(app)[method](base + '/goals').expect(401);
  await request(app).get(base + '/ingredients').expect(401);
  await request(app).post(base + '/lookup').expect(401);
  await request(app).post(base + '/calculate').expect(401);
  await request(app).get('/api/v1/recipes/' + new mongoose.Types.ObjectId() + '/nutrition').expect(401);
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

  it('returns a private generic error on a goal storage failure and recovers', async () => {
    const failure = vi.spyOn(NutritionGoal, 'deleteOne').mockRejectedValueOnce(new Error('internal test detail'));
    try {
      const result = await request(app).delete(base + '/goals').set('Authorization', token)
        .timeout(2000).expect('Cache-Control', /no-store/).expect(500);
      expect(result.text).not.toContain('internal test detail');
    } finally {
      failure.mockRestore();
    }
    await request(app).get(base + '/goals').set('Authorization', token).expect(200);
  });

  it('keeps diary, reports, trends and insights consistent through edits and deletion', async () => {
    const user = await User.create({ fullName: 'Report Cook', email: 'report@example.com', passwordHash: 'unused' });
    const auth = 'Bearer ' + signAccessToken({ id: user.id, role: user.role }).token;
    const path = base + '/intake';
    const date = '2024-12-31';
    const read = async (suffix, query) => (await request(app).get(path + suffix).query(query)
      .set('Authorization', auth).expect('Cache-Control', /no-store/).expect(200)).body.data;
    await request(app).put(base + '/goals').set('Authorization', auth).send({ sodiumMg: 100 }).expect(200);
    const result = await request(app).post(path).set('Authorization', auth).send({
      name: 'Soup', meal: 'dinner', date, servings: 0.5, perServing: { caloriesKcal: 120, sodiumMg: 200 },
    }).expect(201);
    const url = path + '/' + result.body.data.entry.id;
    for (const expected of [100, 300]) {
      if (expected === 300) await request(app).patch(url).set('Authorization', auth).send({ servings: 1.5 }).expect(200);
      const day = await read('', { date });
      expect(day.totals.sodiumMg).toBe(expected);
      const trend = await read('/trends', { end: date, days: 7 });
      expect(trend.series.at(-1).totals).toEqual(day.totals);
      const insights = await read('/insights', { date });
      expect(insights.comparisons[0]).toMatchObject({ average: expected, remaining: 100 - expected });
      expect(insights.suggestions).toEqual([]);
      for (const period of ['week', 'month']) {
        const report = await read('/report', { date, period });
        expect(report.summary.sodiumMg).toMatchObject({ average: expected, met: expected <= 100 ? 1 : 0 });
        expect(report.series.find(row => row.date === date).totals).toEqual(day.totals);
      }
    }
    await request(app).delete(url).set('Authorization', auth).expect(200);
    expect((await read('/report', { date, period: 'week' })).summary.sodiumMg.total).toBeNull();
    expect((await read('/insights', { date })).loggedDays).toBe(0);
    expect((await read('/trends', { end: date, days: 7 })).series.at(-1).totals).toBeNull();
  });

  it('calculates custom ingredient lists and reports incomplete totals', async () => {
    const calculate = ingredients => request(app).post(base + '/calculate').set('Authorization', token).send({ ingredients });
    const rice = { name: 'Cooked Rice', quantity: 200, unit: 'g' };
    const oil = { name: 'Oil', quantity: 1, unit: 'tbsp' };
    const full = (await calculate([rice, oil]).expect(200)).body.data;
    expect(full.totals.caloriesKcal).toBeCloseTo(380.224, 3);
    expect(full.perServing).toEqual(full.totals);
    const split = servings => request(app).post(base + '/calculate').set('Authorization', token)
      .send({ ingredients: [rice, oil], servings });
    expect((await split(2).expect(200)).body.data.perServing.caloriesKcal).toBe(190.112);
    for (const servings of [0, -1, 1.5, 51]) await split(servings).expect(400);
    const partial = (await calculate([rice, { ...oil, unit: 'piece' }, { ...rice, name: 'Unlisted' }])).body.data;
    expect(partial.totals.caloriesKcal).toBeNull();
    expect(partial.ingredients.map(row => row.issue)).toEqual([null, 'unknown_weight', 'missing_reference']);
    for (const rows of [[], [{ ...oil, quantity: 0 }], [{ ...oil, unit: 'box' }], [{ ...oil, calories: 1 }]]) {
      await calculate(rows).expect(400);
    }
  });

  it('scales published recipes, supports optional ingredients and hides drafts', async () => {
    const recipe = await Recipe.create({ ...buildCatalog()[0], status: 'draft', source: 'catalog',
      catalogKey: 'nutrition-test', servings: 2, ingredients: [
        { name: 'Rice', category: 'grain', quantity: 100, unit: 'g' },
        { name: 'Tomato', category: 'vegetable', quantity: 100, unit: 'g', optional: true },
      ] });
    const get = query => request(app).get('/api/v1/recipes/' + recipe.id + '/nutrition').query(query).set('Authorization', token);
    await get({}).expect(404);
    recipe.status = 'published';
    await recipe.save();
    expect((await get({}).expect(200)).body.data.totals.caloriesKcal).toBe(383);
    const scaled = (await get({ servings: 4, includeOptional: false })).body.data;
    expect(scaled.totals.caloriesKcal).toBe(730);
    expect(scaled.perServing.caloriesKcal).toBe(182.5);
    expect(scaled.ingredients[0].perServing).toEqual({ grams: 50, caloriesKcal: 182.5 });
    expect((await get({ servings: 1, includeOptional: false })).body.data.perServing).toEqual(scaled.perServing);
    await get({ servings: 51 }).expect(400);
    await get({ includeOptional: 'maybe' }).expect(400);
  });

  it('validates goals, isolates users and replaces or deletes targets', async () => {
    const other = await User.create({ fullName: 'Other Cook', email: 'other@example.com', passwordHash: 'unused' });
    const second = 'Bearer ' + signAccessToken({ id: other.id, role: other.role }).token;
    const goals = (method, auth = token) => request(app)[method](base + '/goals').set('Authorization', auth);
    const read = async auth => (await goals('get', auth).expect('Cache-Control', /no-store/).expect(200)).body.data.targets;
    expect(await read()).toBeNull();
    for (const invalid of [{}, { caloriesKcal: -1 }, { proteinG: 0 }, { carbsG: '20' },
      { fatG: 12.34 }, { sodiumMg: 100001 }, { fiberG: 11, userId: other.id }, { weight: 70 }]) {
      await goals('put').send(invalid).expect(400);
    }
    const initial = { caloriesKcal: 2150, proteinG: 75.5, carbsG: 240, fatG: 60, fiberG: 25, sodiumMg: 2000 };
    await goals('put').send(initial).expect(200);
    expect(await read()).toEqual(initial);
    expect(await read(second)).toBeNull();
    await goals('put', second).send({ carbsG: 200 }).expect(200);
    await goals('put').send({ proteinG: 60 }).expect(200);
    expect(await read()).toEqual({ proteinG: 60 });
    await goals('delete').expect(204);
    expect(await read()).toBeNull();
    expect(await read(second)).toEqual({ carbsG: 200 });
  });

  it('isolates diary entries, tracks portions by calendar day and preserves recipe values', async () => {
    const path = base + '/intake';
    const date = '2028-02-29';
    const other = await User.create({ fullName: 'Diary Cook', email: 'diary@example.com', passwordHash: 'unused' });
    const second = 'Bearer ' + signAccessToken({ id: other.id, role: other.role }).token;
    const day = async (when = date, auth = token) => (await request(app).get(path).query({ date: when })
      .set('Authorization', auth).expect('Cache-Control', /no-store/).expect(200)).body.data;
    const add = body => request(app).post(path).set('Authorization', token).send(body);
    await request(app).get(path).expect(401);
    const recipe = await Recipe.create({ ...buildCatalog()[0], title: 'Diary Fixture', slug: 'diary-fixture',
      status: 'draft', source: 'catalog', catalogKey: 'diary-test', servings: 2, ingredients: [
        { name: 'Rice', category: 'grain', quantity: 100, unit: 'g' },
        { name: 'Tomato', category: 'vegetable', quantity: 100, unit: 'g', optional: true },
      ] });
    const body = { date, recipeId: recipe.id, servings: 0.5, meal: 'lunch', includeOptional: false };
    await add(body).expect(404);
    recipe.status = 'published';
    await recipe.save();
    for (const invalid of [{ date: '2027-02-29' }, { servings: 0 }, { servings: 1.001 },
      { userId: other.id }, { perServing: { caloriesKcal: 0 } }]) await add({ ...body, ...invalid }).expect(400);
    const { entry } = (await add(body).expect(201)).body.data;
    expect(entry.consumed.caloriesKcal).toBe(91.25);
    await recipe.deleteOne();
    expect((await day(date, second)).entries).toEqual([]);
    const url = path + '/' + entry.id;
    await request(app).patch(url).set('Authorization', second).send({ servings: 1 }).expect(404);
    await request(app).delete(url).set('Authorization', second).expect(404);
    await request(app).put(base + '/goals').set('Authorization', token).send({ caloriesKcal: 2000 }).expect(200);
    await add({ date, meal: 'snack', servings: 2, name: 'Label', perServing: { caloriesKcal: 1000, fatG: 0 } }).expect(201);
    expect(await day()).toMatchObject({ totals: { caloriesKcal: 2091.25, proteinG: null },
      remaining: { caloriesKcal: -91.25, proteinG: null } });
    const next = '2028-03-01';
    await request(app).patch(url).set('Authorization', token).send({ date: next, meal: 'dinner', servings: 2 }).expect(200);
    expect((await day()).totals.fatG).toBe(0);
    expect((await day(next)).totals.caloriesKcal).toBe(365);
    const trends = (days, auth = token) => request(app).get(path + '/trends')
      .query({ days, end: next }).set('Authorization', auth);
    await request(app).get(path + '/trends').expect(401);
    await trends(31).expect(400);
    const { series, targets } = (await trends(7).expect('Cache-Control', /no-store/).expect(200)).body.data;
    expect(series).toHaveLength(7);
    expect(series[0]).toEqual({ date: '2028-02-24', totals: null });
    expect(series[5]).toMatchObject({ date, totals: { caloriesKcal: 2000, fatG: 0, proteinG: null } });
    expect(series[6].totals).toEqual((await day(next)).totals);
    expect(targets.caloriesKcal).toBe(2000);
    const isolated = (await trends(30, second).expect(200)).body.data.series;
    expect(isolated).toHaveLength(30);
    expect(isolated.every(item => item.totals === null)).toBe(true);
    const report = (period, header = token) => request(app).get(path + '/report')
      .query({ date, period }).set('Authorization', header);
    await request(app).get(path + '/report').expect(401);
    await report('year').expect(400);
    const month = (await report('month').expect('Cache-Control', /no-store/).expect(200)).body.data;
    expect(month).toMatchObject({ start: '2028-02-01', end: date, loggedDays: 1 });
    expect(month.summary.caloriesKcal).toMatchObject({ average: 2000, known: 1, met: 1 });
    expect(month.summary.fatG).toMatchObject({ total: 0, known: 1, met: null });
    expect(month.summary.proteinG).toMatchObject({ average: null, total: null, known: 0 });
    const week = (await report('week').expect(200)).body.data;
    expect(week.summary.caloriesKcal).toMatchObject({ average: 1182.5, total: 2365, known: 2, met: 1 });
    expect((await report('week', second).expect(200)).body.data.loggedDays).toBe(0);
    await request(app).delete(url).set('Authorization', token).expect(200);
    expect((await day(next)).totals.caloriesKcal).toBe(0);
  });

  it('suggests compatible published servings and isolates seven-day comparisons', async () => {
    const user = await User.create({ fullName: 'Insight Cook', email: 'insights@example.com', passwordHash: 'unused' });
    const auth = 'Bearer ' + signAccessToken({ id: user.id, role: user.role }).token;
    const path = base + '/intake/insights';
    const date = '2029-01-01';
    const read = async (header = auth) => (await request(app).get(path).query({ date })
      .set('Authorization', header).expect('Cache-Control', /no-store/).expect(200)).body.data;
    await request(app).get(path).expect(401);
    await request(app).get(path).query({ date, userId: user.id }).set('Authorization', auth).expect(400);
    await request(app).put(base + '/goals').set('Authorization', auth).send({ caloriesKcal: 2000 }).expect(200);
    expect((await read()).suggestions).toEqual([]);
    for (const [when, caloriesKcal] of [[date, 100], ['2028-12-26', 0], ['2028-12-25', 999]]) {
      await request(app).post(base + '/intake').set('Authorization', auth)
        .send({ date: when, meal: 'snack', servings: 1, name: 'Label', perServing: { caloriesKcal } }).expect(201);
    }
    const fixture = await Recipe.create({ ...buildCatalog()[0], status: 'published', source: 'catalog',
      title: 'Insight Rice', slug: 'insight-rice', catalogKey: 'insight-rice', servings: 2,
      ingredients: [{ name: 'Rice', category: 'grain', quantity: 100, unit: 'g' }] });
    const result = await read();
    expect(result.comparisons[0]).toMatchObject({ days: 2, below: 2, average: 50, remaining: 1900 });
    expect(result.suggestions).toContainEqual(expect.objectContaining({ id: fixture.id, amount: 182.5 }));
    expect((await read(token)).loggedDays).toBe(0);
    await UserPreference.create({ userId: user.id, excludedIngredients: ['Rice'] });
    expect((await read()).suggestions.map(row => row.id)).not.toContain(fixture.id);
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
