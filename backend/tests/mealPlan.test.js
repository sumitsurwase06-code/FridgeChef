import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { UserPreference } from '../src/models/UserPreference.js';
import * as planner from '../src/services/ai/mealPlanner.js';
import request from 'supertest';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { User } from '../src/models/User.js';
import { Recipe } from '../src/models/Recipe.js';
import { PlannedMeal } from '../src/models/PlannedMeal.js';
import { PantryItem } from '../src/models/PantryItem.js';
import { planningStock, pantrySuggestions } from '../src/services/planningPantry.js';
import { FoodEntry } from '../src/models/FoodEntry.js';
import { goalTracker } from '../src/services/nutrition/planner.js';
import { seedNutrition } from '../src/services/nutrition/seedNutrition.js';
import { buildCatalog } from '../src/data/recipes/catalog.js';
import { signAccessToken } from '../src/services/auth/tokenService.js';

const app = createApp({ isTest: true });
const path = '/api/v1/meal-plans';

it('uses personal servings, resets daily, penalizes sodium excess and never rewards sodium intake', () => {
  const date = '2030-05-06';
  const targets = { proteinG: 40, sodiumMg: 500 };
  const tracker = goalTracker(targets, [{ date, servings: 4, recipe: { perServing: { proteinG: 20, sodiumMg: 400 } } }]);
  const options = [250, 50].map((sodiumMg, index) => ({
    _id: index, perServing: { proteinG: 20, sodiumMg },
  }));
  const rows = pantrySuggestions(null, options, [{ date, meal: 'dinner' }], 4, [0], false, tracker);
  expect(rows[0].recipeId).toBe('1');
  expect(tracker.score(date, { proteinG: 10, sodiumMg: 0 })).toBe(0);
  expect(tracker.score(date, { proteinG: 0, sodiumMg: 45 })).toBe(0);
  expect(tracker.score('2030-05-07', options[0].perServing)).toBeGreaterThan(0);
  expect(tracker.score(date, { proteinG: null, sodiumMg: 0 })).toBeLessThan(0);
});

it('allocates earliest expiry first, scales servings and shows exact shortages without mutating stock', () => {
  const rice = { name: 'Rice', unit: 'g', quantity: 100 };
  const batches = [{ ...rice, quantity: 0.1, unit: 'kg' }, { ...rice, expiryDate: new Date('2030-01-01') }];
  const recipe = { _id: 'rice', title: 'Rice', servings: 2, ingredients: [rice, { name: 'Salt', unit: 'g', quantity: 2, optional: true }] };
  const slots = ['2030-01-01', '2030-01-02', '2030-01-03'].map(date => ({ date, meal: 'lunch' }));
  const result = pantrySuggestions(planningStock(batches), [recipe], slots, 2, null, false);
  expect(result.map(row => row.pantry.ready)).toEqual([true, true, false]);
  expect(result[2].pantry.missing[0].shortfall).toBe(100);
  expect(pantrySuggestions(planningStock(batches), [recipe], slots, 3, null, true)).toHaveLength(1);
  expect(pantrySuggestions(planningStock(batches), [recipe], slots.slice(1), 3, null, true)).toHaveLength(0);
  expect(batches[0].quantity).toBe(0.1);
});

it('requires authentication on all plan endpoints', async () => {
  for (const method of ['get', 'delete']) await request(app)[method](path + '/history').expect(401);
  for (const action of ['preview', 'apply', 'replace']) await request(app).post(path + '/' + action).expect(401);
  for (const method of ['get', 'post']) await request(app)[method](path).expect(401);
  for (const method of ['get', 'patch', 'delete']) {
    await request(app)[method](path + '/' + new mongoose.Types.ObjectId()).expect(401);
  }
});

describe.runIf(process.env.RECIPE_MONGO_TEST === '1')('Meal planner', () => {
  const db = 'fridgechef_plan_test_' + new mongoose.Types.ObjectId();
  let owner, other, first, second, draft;
  const call = (method, id, auth = owner) => request(app)[method](path + (id ? '/' + id : ''))
    .set('Authorization', auth).expect('Cache-Control', /no-store/);
  const meal = () => ({ date: '2028-02-29', meal: 'dinner', recipeId: first.id, servings: 2 });

  beforeAll(async () => {
    await mongoose.connect('mongodb://127.0.0.1:27017/' + db, { serverSelectionTimeoutMS: 5000 });
    await PlannedMeal.init();
    const users = await User.create(['alice', 'bob'].map(name => ({
      fullName: name, email: name + '@example.com', passwordHash: 'unused',
    })));
    [owner, other] = users.map(user => 'Bearer ' + signAccessToken({ id: user.id, role: user.role }).token);
    [first, second, draft] = await Recipe.create(buildCatalog().slice(0, 3).map((row, i) => ({
      ...row, source: 'catalog', catalogKey: 'plan-' + i, status: i === 2 ? 'draft' : 'published',
    })));
  }, 15000);
  afterAll(async () => {
    try {
      if (mongoose.connection.name === db && mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase();
    } finally {
      await mongoose.disconnect();
    }
  });

  it('rejects invalid dates, portions, injected owners, drafts and unsupported ranges', async () => {
    for (const fields of [{ date: '2027-02-29' }, { meal: 'other' }, { servings: 0 }, { servings: 1.5 },
      { servings: 51 }, { userId: first.id }, { recipeId: 'bad' }]) {
      await call('post').send({ ...meal(), ...fields }).expect(400);
    }
    await call('post').send({ ...meal(), recipeId: draft.id }).expect(404);
    await call('get').query({ start: meal().date, days: 8 }).expect(400);
    await call('patch', first.id).send({}).expect(400);
  });

  it('isolates accounts and rejects simultaneous duplicates without logging food', async () => {
    const body = { ...meal(), date: '2028-04-01' };
    const results = await Promise.all([call('post').send(body), call('post').send(body)]);
    expect(results.map(res => res.status).sort()).toEqual([201, 409]);
    const { entry } = results.find(res => res.status === 201).body.data;
    expect(entry).not.toHaveProperty('userId');
    await call('get', entry.id, other).expect(404);
    await call('patch', entry.id, other).send({ servings: 4 }).expect(404);
    await call('delete', entry.id, other).expect(404);
    expect((await call('get', null, other).query({ start: body.date })).body.data.entries).toEqual([]);
    await call('post', null, other).send(body).expect(201);
    expect(await FoodEntry.countDocuments()).toBe(0);
  });

  it('previews without writing and rechecks occupied slots and preferences before saving', async () => {
    const user = await User.findOne({ email: 'bob@example.com' });
    const profile = await UserPreference.create({ userId: user.id, maximumCookingTime: 300, defaultServings: 3 });
    const options = { start: '2030-12-30', days: 7, meals: ['lunch', 'dinner'], mode: 'ai' };
    const post = (action, body) => call('post', action, other).send(body);
    await post('preview', { ...options, days: 14 }).expect(400);
    await post('apply', { entries: [{ ...meal(), userId: user.id }] }).expect(400);
    const select = vi.spyOn(planner, 'selectRecipes').mockResolvedValue(Array(14).fill(0));
    try {
      const plan = (await post('preview', options).expect(200)).body.data;
      expect(plan.source).toBe('gemini');
      expect(plan.entries).toHaveLength(14);
      expect(plan.entries.at(-1).date).toBe('2031-01-05');
      expect(plan.entries[0].servings).toBe(3);
      expect(plan.entries[0].recipeId).not.toBe(plan.entries[1].recipeId);
      expect(await PlannedMeal.countDocuments({ date: options.start })).toBe(0);
      const entries = plan.entries.slice(0, 2).map(({ recipeId, date, meal, servings }) => ({ recipeId, date, meal, servings }));
      await call('post', null, other).send(entries[0]).expect(201);
      expect((await post('apply', { entries }).expect(200)).body.data).toEqual({ added: 1, skipped: 1 });
      expect((await post('apply', { entries }).expect(200)).body.data.added).toBe(0);
      expect((await post('preview', { ...options, days: 1 }).expect(200)).body.data.reason).toBe('full');
      profile.excludedIngredients = [first.ingredients[0].name];
      await profile.save();
      expect((await post('apply', { entries: [{ ...meal(), date: '2031-01-06' }] }).expect(200)).body.data.added).toBe(0);
      const local = (await post('preview', { ...options, mode: 'local' }).expect(200)).body.data;
      expect(local.entries.every(row => row.recipeId !== first.id && row.recipeId !== draft.id)).toBe(true);
      expect(select).toHaveBeenCalledTimes(1);
    } finally {
      select.mockRestore();
    }
  });

  it('respects saved meals and account stock, and checks pantry-only saves against fresh quantities', async () => {
    const user = await User.findOne({ email: 'alice@example.com' });
    const recipe = await Recipe.create({ ...buildCatalog()[0], title: 'Planner rice', slug: 'planner-rice',
      source: 'catalog', catalogKey: 'planner-rice', status: 'published', servings: 1,
      ingredients: [{ name: 'Rice', category: 'grain', unit: 'g', quantity: 100 }] });
    const item = await PantryItem.create({ userId: user.id, name: 'Rice', quantity: 200, unit: 'g' });
    const options = { start: '2090-04-01', days: 1, mode: 'local', pantry: 'only', meals: ['lunch', 'dinner'], servings: 1 };
    const preview = async () => (await call('post', 'preview').send(options).expect(200)).body.data;
    await call('post').send({ date: options.start, meal: 'breakfast', servings: 1, recipeId: recipe.id }).expect(201);
    const plan = await preview();
    expect(plan.unfilled).toBe(1);
    expect(plan.entries[0]).toMatchObject({ recipeId: recipe.id, meal: 'lunch', pantry: { ready: true } });
    expect((await call('post', 'preview', other).send(options).expect(200)).body.data.entries).toEqual([]);
    expect((await PantryItem.findById(item.id)).quantity).toBe(200);
    await PantryItem.updateOne({ _id: item.id }, { quantity: 150 });
    const entries = [{ date: options.start, meal: 'lunch', recipeId: recipe.id, servings: 1 }];
    const pantryWindow = { start: options.start, days: 1 };
    const apply = () => call('post', 'apply').send({ entries, pantryWindow }).expect(200);
    expect((await apply()).body.data.skipped).toBe(1);
    await PantryItem.updateOne({ _id: item.id }, { quantity: 200 });
    expect((await apply()).body.data.added).toBe(1);
    expect((await PantryItem.findById(item.id)).quantity).toBe(200);
    await recipe.deleteOne();
  });

  it('filters saved and catalog results and rechecks manual and generated meals after preference changes', async () => {
    const user = await User.create({ fullName: 'Planner tester', email: 'diet@example.com', passwordHash: 'unused' });
    const auth = 'Bearer ' + signAccessToken({ id: user.id, role: user.role }).token;
    const rice = { name: 'Rice', quantity: 100, unit: 'g', category: 'grain' };
    const create = (key, ingredients) => Recipe.create({
      ...buildCatalog()[0], title: 'Filter fixture ' + key, slug: 'filter-' + key, catalogKey: 'filter-' + key,
      source: 'catalog', status: 'published', ingredients, allergens: [], diet: 'vegan',
    });
    const plain = await create('plain', [rice]);
    const nuts = await create('nuts', [rice, { ...rice, name: 'Peanut', optional: true }]);
    await User.updateOne({ _id: user.id }, { savedRecipeIds: [plain.id, nuts.id] });
    const body = { ...meal(), recipeId: nuts.id };
    const { entry } = (await call('post', null, auth).send(body).expect(201)).body.data;
    expect(entry.recipe.compatibility.status).toBe('no_profile');
    await UserPreference.create({ userId: user.id, allergies: ['Peanut'], dietaryPreference: 'vegan' });
    for (const mode of ['matches', 'saved']) {
      const result = await request(app).get('/api/v1/recipes/' + mode).set('Authorization', auth)
        .query({ search: 'Filter fixture', compatibleOnly: true, limit: 1 }).expect(200);
      expect(result.body.data.pagination.total).toBe(1);
      expect(result.body.data[mode][0].recipe.id).toBe(plain.id);
    }
    const plan = (await call('get', null, auth).query({ start: body.date }).expect(200)).body.data;
    expect(plan.filters.allergies).toEqual(['Peanut']);
    expect(plan.entries[0].recipe.compatibility.conflicts).toContainEqual(
      expect.objectContaining({ type: 'allergy', optional: true, name: 'Peanut' }));
    await call('patch', entry.id, auth).send({ servings: 4 }).expect(422);
    const rejected = await call('post', null, auth).send({ ...body, meal: 'lunch' }).expect(422);
    expect(rejected.body.error.code).toBe('MEAL_RESTRICTION_CONFLICT');
    const applied = await call('post', 'apply', auth).send({ entries: [{ ...body, meal: 'lunch' }] }).expect(200);
    expect(applied.body.data.skipped).toBe(1);
    const changed = await call('patch', entry.id, auth).send({ recipeId: plain.id }).expect(200);
    expect(changed.body.data.entry.recipe.compatibility.status).toBe('no_known_conflict');
    await UserPreference.updateOne({ userId: user.id }, { excludedIngredients: ['Rice'] });
    await call('delete', entry.id, auth).expect(204);
  });

  it('uses saved goals privately in previews without creating food diary records', async () => {
    await seedNutrition();
    const date = '2032-05-01';
    await request(app).put('/api/v1/nutrition/goals').set('Authorization', owner)
      .send({ caloriesKcal: 1800, sodiumMg: 2000 }).expect(200);
    await call('post').send({ ...meal(), date, servings: 4 }).expect(201);
    const plan = (await call('get').query({ start: date }).expect(200)).body.data;
    expect(plan.targets.caloriesKcal).toBe(1800);
    const portion = plan.entries[0].recipe.perServing;
    expect(portion.caloriesKcal).toBeGreaterThan(0);
    const preview = async (auth, useGoals) => (await call('post', 'preview', auth)
      .send({ start: date, days: 1, meals: ['lunch'], mode: 'local', useGoals }).expect(200)).body.data;
    const result = await preview(owner, true);
    expect(result.goalsApplied).toBe(true);
    expect(result.existing[0].recipe.perServing).toEqual(portion);
    expect(result.entries[0].recipe.perServing.caloriesKcal).toBeGreaterThan(0);
    expect((await preview(owner, false)).goalsApplied).toBe(false);
    expect((await preview(other, true)).targets).toBeNull();
    expect(await FoodEntry.countDocuments()).toBe(0);
  });

  it('regenerates a single dish without losing its slot or overwriting concurrent edits', async () => {
    const start = '2036-06-04';
    const slot = { ...meal(), date: start, servings: 5 };
    const { entry } = (await call('post').send(slot).expect(201)).body.data;
    const original = { ...slot, id: entry.id };
    const options = { start, days: 1, original };
    const preview = { ...options, mode: 'local', meals: ['dinner'] };
    const post = (action, data, auth = owner) => call('post', action, auth).send(data);
    await post('preview', preview, other).expect(404);
    const plan = (await post('preview', preview).expect(200)).body.data;
    expect(plan.entries).toHaveLength(1);
    const { recipeId } = plan.entries[0];
    expect(recipeId).not.toBe(first.id);
    expect(plan.entries[0]).toMatchObject({ date: start, servings: 5, meal: 'dinner' });
    expect(plan.existing).toEqual([]);
    expect((await call('get', entry.id)).body.data.entry.recipeId).toBe(first.id);
    const change = { ...options, recipeId };
    await post('replace', change, other).expect(404);
    await post('replace', { ...change, recipeId: first.id }).expect(409);
    await post('replace', { ...change, recipeId: draft.id }).expect(409);
    await call('patch', entry.id).send({ servings: 6 }).expect(200);
    await post('replace', change).expect(409);
    const updated = await post('replace', { ...change, original: { ...original, servings: 6 } }).expect(200);
    expect(updated.body.data.entry).toMatchObject({ id: entry.id, date: start, meal: 'dinner', recipeId, servings: 6 });
    await post('replace', change).expect(409);
    await call('delete', entry.id).expect(204);
  });

  it('keeps private change snapshots, filters both move dates and clears without removing plans', async () => {
    const user = await User.create({ fullName: 'History Cook', email: 'history@example.com', passwordHash: 'unused' });
    const auth = 'Bearer ' + signAccessToken({ id: user.id, role: user.role }).token;
    const history = async query => (await call('get', 'history', auth).query(query).expect(200)).body.data;
    const date = '2035-01-01';
    const next = '2035-01-02';
    await call('get', 'history', auth).query({ userId: user.id }).expect(400);
    await call('post', 'apply', auth).send({ entries: [{ ...meal(), date }] }).expect(200);
    const plan = (await call('get', null, auth).query({ start: date }).expect(200)).body.data;
    const id = plan.entries[0].id;
    await call('patch', id, auth).send({ date: next }).expect(200);
    await call('patch', id, auth).send({ recipeId: second.id }).expect(200);
    await call('patch', id, auth).send({ servings: 5 }).expect(200);
    await call('delete', id, auth).expect(204);
    const { events } = await history({});
    expect(events.map(row => row.action)).toEqual(['removed', 'edited', 'replaced', 'moved', 'generated']);
    expect(events[0].before.servings).toBe(5);
    expect(events[2].before.title).toBe(first.title);
    expect(events[2].after.title).toBe(second.title);
    expect((await history({ date })).events).toHaveLength(2);
    expect((await history({ date: next })).events).toHaveLength(4);
    expect((await call('get', 'history', other).query({ date })).body.data.events).toEqual([]);
    const created = (await call('post', null, auth).send({ ...meal(), date })).body.data.entry;
    for (let servings = 3; servings <= 8; servings++) await call('patch', created.id, auth).send({ servings }).expect(200);
    expect((await history({})).hasMore).toBe(true);
    expect((await history({ page: 2 })).events).toHaveLength(2);
    await UserPreference.create({ userId: user.id, excludedIngredients: [first.ingredients[0].name] });
    expect((await history({})).events[0].after.recipe.compatibility.status).toBe('conflict');
    await call('delete', 'history', auth).expect(204);
    expect((await history({})).events).toEqual([]);
    await call('get', created.id, auth).expect(200);
  });

  it('round-trips a full week across New Year and records only committed changes', async () => {
    const user = await User.create({ fullName: 'Weekly Cook', email: 'week@example.com', passwordHash: 'unused' });
    const auth = 'Bearer ' + signAccessToken({ id: user.id, role: user.role }).token;
    const start = '2040-12-31';
    const options = { start, days: 7, meals: ['breakfast', 'lunch', 'dinner', 'snack'],
      servings: 3, mode: 'local', pantry: 'prefer' };
    const post = (action, body) => call('post', action, auth).send(body).expect(200);
    const history = async page => (await call('get', 'history', auth).query({ page }).expect(200)).body.data;
    const preview = (await post('preview', options)).body.data;
    expect(preview.entries).toHaveLength(28);
    expect((await history(1)).events).toEqual([]);
    const entries = preview.entries.map(({ recipeId, date, meal, servings }) =>
      ({ recipeId: recipeId.toUpperCase(), date, meal, servings }));
    await call('post', 'apply', auth).send({ entries: [...entries, entries[0]] }).expect(400);
    await call('post', 'apply', auth).send({ entries, pantryWindow: { start, days: 1 } }).expect(400);
    expect((await post('apply', { entries })).body.data).toEqual({ added: 28, skipped: 0 });
    expect((await post('apply', { entries })).body.data).toEqual({ added: 0, skipped: 28 });
    expect((await post('preview', options)).body.data.reason).toBe('full');
    const week = (await call('get', null, auth).query({ start }).expect(200)).body.data;
    expect(week.end).toBe('2041-01-06');
    expect(week.entries).toHaveLength(28);
    expect(new Set(week.entries.map(row => row.date + row.meal)).size).toBe(28);
    for (const [i, row] of week.entries.entries()) {
      expect(row).toMatchObject({ ...entries[i], recipeId: entries[i].recipeId.toLowerCase() });
    }
    const events = (await Promise.all([1, 2, 3].map(history))).flatMap(page => page.events);
    expect(new Set(events.map(event => event.id)).size).toBe(28);
    expect(events.every(event => event.action === 'generated')).toBe(true);
    expect((await call('get', null, other).query({ start }).expect(200)).body.data.entries).toEqual([]);
    expect(await FoodEntry.countDocuments({ userId: user.id })).toBe(0);
  });

  it('orders dishes, moves and replaces meals across month boundaries and hides unpublished details', async () => {
    const { entry } = (await call('post').send(meal()).expect(201)).body.data;
    expect(entry.recipe.title).toBe(first.title);
    await call('post').send({ ...meal(), meal: 'breakfast' }).expect(201);
    await call('post').send({ ...meal(), recipeId: second.id }).expect(201);
    await call('patch', entry.id).send({ recipeId: second.id }).expect(409);
    const day = await call('get').query({ start: meal().date, days: 1 }).expect(200);
    expect(day.body.data.entries.map(row => row.meal)).toEqual(['breakfast', 'dinner', 'dinner']);
    const changes = { date: '2028-03-01', meal: 'lunch', servings: 4, recipeId: second.id };
    await call('patch', entry.id).send(changes).expect(200);
    const week = (await call('get').query({ start: '2028-02-24' }).expect(200)).body.data;
    expect(week.end).toBe('2028-03-01');
    expect(week.entries.at(-1)).toMatchObject(changes);
    await Recipe.updateOne({ _id: second.id }, { status: 'draft' });
    expect((await call('get', entry.id).expect(200)).body.data.entry.recipe).toBeNull();
    await call('delete', entry.id).expect(204);
    await call('get', entry.id).expect(404);
  });
});
it('restarts variety scoring after all equally stocked recipes have been used', () => {
  const rice = { name: 'Rice', quantity: 10, unit: 'g' };
  const options = ['a', 'b'].map(_id => ({ _id, servings: 1, ingredients: [rice] }));
  const slots = ['breakfast', 'lunch', 'dinner', 'snack'].map(meal => ({ meal, date: '2040-12-31' }));
  const stock = planningStock([{ ...rice, quantity: 40 }]);
  expect(pantrySuggestions(stock, options, slots, 1, null, true).map(row => row.recipeId))
    .toEqual(['a', 'b', 'a', 'b']);
});
