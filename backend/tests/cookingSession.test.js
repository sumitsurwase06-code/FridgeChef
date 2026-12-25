import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { FoodEntry } from '../src/models/FoodEntry.js';
import { PantryItem } from '../src/models/PantryItem.js';
import { indexPantry } from '../src/services/recipe/ingredientMatcher.js';
import { substitutions } from '../src/services/recipe/substitutions.js';
import { CookingSession } from '../src/models/CookingSession.js';
import { User } from '../src/models/User.js';
import { UserPreference } from '../src/models/UserPreference.js';
import { Recipe } from '../src/models/Recipe.js';
import { RecipeHistory } from '../src/models/RecipeActivity.js';
import { buildCatalog } from '../src/data/recipes/catalog.js';
import { signAccessToken } from '../src/services/auth/tokenService.js';

const app = createApp({ isTest: true });
const base = '/api/v1/cooking-sessions';
it('protects all session operations', async () => {
  await request(app).get(base + '/id/nutrition').expect(401);
  await request(app).post(base + '/id/nutrition').expect(401);
  await request(app).post(base + '/id/consumption').expect(401);
  await request(app).get(base + '/id/substitutions').expect(401);
  for (const [method, path] of [['post', ''], ['get', '/current'], ['get', '/id'], ['patch', '/id']]) {
    await request(app)[method](base + path).expect(401);
  }
});

it('reserves recipe stock before suggesting swaps and respects units, diet and allergens', () => {
  const tofu = { name: 'Tofu', quantity: 100, unit: 'g' };
  const paneer = { name: 'Paneer', quantity: 200, unit: 'g' };
  const stock = indexPantry([{ ...tofu, quantity: 0.25, unit: 'kg' }]);
  const [result] = substitutions([paneer, tofu], stock);
  expect(result.options).toMatchObject([{ name: 'Tofu', available: 150, missing: 50, allergens: ['Soy'] }]);
  const profile = { allergies: ['Soy'], excludedIngredients: [], dietaryPreference: 'vegan' };
  expect(substitutions([paneer, tofu, { ...paneer, unit: 'piece' }], new Map(), profile)
    .map(row => row.options)).toEqual([[], [], []]);
  expect(substitutions([{ ...paneer, unit: 'piece' }], new Map())[0].options).toEqual([]);
  const beans = substitutions([{ name: 'Cooked Chickpea', quantity: 50, unit: 'g' }],
    indexPantry([{ name: 'Cooked Black Bean', quantity: 50, unit: 'g' }]));
  expect(beans[0].options[0].name).toBe('Cooked Black Bean');
});

describe.runIf(process.env.RECIPE_MONGO_TEST === '1')('Guided cooking', () => {
  const db = 'fridgechef_cooking_test_' + new mongoose.Types.ObjectId();
  let users, recipe;
  beforeAll(async () => {
    await mongoose.connect('mongodb://127.0.0.1:27017/' + db, { serverSelectionTimeoutMS: 5000 });
    await CookingSession.init();
    users = await User.create(['alice', 'bob', 'cathy', 'dan', 'ella', 'frank', 'grace'].map(name => ({
      fullName: name, email: name + '@example.com', passwordHash: 'unused',
    })));
    recipe = await Recipe.create({ ...buildCatalog()[0], source: 'catalog', catalogKey: 'session-fixture',
      status: 'published', servings: 2, steps: ['Prepare', 'Cook', 'Serve'],
      ingredients: [{ name: 'Milk', quantity: 100, unit: 'ml', category: 'dairy' }] });
  }, 15000);
  afterAll(async () => {
    try {
      if (mongoose.connection.name === db && mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase();
    } finally { await mongoose.disconnect(); }
  });
  const call = (method, path, user = 0) => request(app)[method](base + path)
    .set('Authorization', 'Bearer ' + signAccessToken({ id: users[user].id, role: 'user' }).token)
    .expect('Cache-Control', /no-store/);
  const start = (user = 0) => call('post', '', user).send({ recipeId: recipe.id, servings: 3 });

  it('repairs interrupted Cooked history on reload without duplicating or restoring cleared history', async () => {
    const session = (await start(6).expect(201)).body.data.session;
    const path = '/' + session.id;
    const move = (action, version) => call('patch', path, 6).send({ action, version });
    await move('next', 0).expect(200);
    await move('next', 1).expect(200);
    const interrupted = vi.spyOn(RecipeHistory, 'updateOne').mockRejectedValueOnce(new Error('Simulated history failure'));
    try {
      await move('complete', 2).expect(500);
    } finally { interrupted.mockRestore(); }
    const owner = { userId: users[6].id };
    const saved = await CookingSession.findById(session.id);
    expect(saved.historyPending).toBe(true);
    await call('get', path, 1).expect(404);
    expect(await RecipeHistory.countDocuments(owner)).toBe(0);
    const restored = (await call('get', path, 6).expect(200)).body.data.session;
    expect(restored.status).toBe('completed');
    await move('complete', 2).expect(200);
    expect(await RecipeHistory.countDocuments(owner)).toBe(1);
    expect((await RecipeHistory.findOne(owner)).cookedAt).toEqual(saved.endedAt);
    expect(await FoodEntry.countDocuments(owner)).toBe(0);
    await RecipeHistory.deleteMany(owner);
    await call('get', path, 6).expect(200);
    expect(await RecipeHistory.countDocuments(owner)).toBe(0);
  });

  it('persists independent timers, rejects stale writes and clears timers on cancellation', async () => {
    const session = (await start(3).expect(201)).body.data.session;
    const path = '/' + session.id;
    const change = (version, action, fields = {}) => call('patch', path, 3).send({ version, action, ...fields });
    const timer = { label: 'Sauce', seconds: 90 };
    await change(0, 'timer-start', { ...timer, seconds: 0 }).expect(400);
    await change(0, 'timer-start', { ...timer, seconds: 86401 }).expect(400);
    const first = (await change(0, 'timer-start', timer).expect(200)).body.data.session.timers[0];
    const target = { timerId: first.id };
    await change(0, 'timer-start', timer).expect(409);
    await change(1, 'timer-start', { label: 'Rice', seconds: 60 }).expect(200);
    const frozen = (await change(2, 'timer-pause', target).expect(200)).body.data.session.timers[0];
    expect(frozen.paused).toBe(true);
    await change(3, 'pause').expect(200);
    const restored = (await call('get', path, 3)).body.data.session;
    expect(restored.timers[0]).toEqual(frozen);
    expect(restored.timers[1].paused).toBe(false);
    await change(4, 'timer-resume', target).expect(200);
    await change(5, 'timer-restart', target).expect(200);
    await change(6, 'timer-remove', target).expect(200);
    for (let version = 7; version < 14; version++) {
      await change(version, 'timer-start', { label: 'Batch ' + version, seconds: 86400 }).expect(200);
    }
    await change(14, 'timer-start', timer).expect(409);
    expect((await change(14, 'cancel').expect(200)).body.data.session.timers).toEqual([]);
    await change(15, 'timer-start', timer).expect(409);
    await call('get', path + '/consumption', 3).expect(409);
    await call('get', path + '/nutrition', 3).expect(409);
    await call('post', path + '/nutrition', 3).send({ date: '2031-04-01', meal: 'lunch', servings: 1 }).expect(409);
  });

  it('checks live stock and restrictions for the owner without modifying progress', async () => {
    const session = (await start(4).expect(201)).body.data.session;
    const path = '/' + session.id + '/substitutions';
    await call('get', path, 1).expect(404);
    const userId = users[4].id;
    const batch = { userId, name: 'Milk', quantity: 50, unit: 'ml' };
    await PantryItem.create([batch, { ...batch, userId: users[1].id }, { ...batch, expiryDate: new Date('2000-01-01') },
      { ...batch, name: 'Coconut Milk', unit: 'l', quantity: 0.2 }]);
    const get = async () => (await call('get', path, 4).expect(200)).body.data.suggestions;
    expect(await get()).toMatchObject([{ shortfall: 100, options: [{ name: 'Coconut Milk', quantity: 100, missing: 0 }] }]);
    await UserPreference.create({ userId, excludedIngredients: ['Coconut Milk'] });
    expect((await get())[0].options).toEqual([]);
    await call('patch', '/' + session.id, 4).send({ action: 'cancel', version: 0 }).expect(200);
    await call('get', path, 4).expect(409);
  });

  it('confirms scaled pantry usage once and resumes interrupted deductions across batches', async () => {
    const session = (await start(5).expect(201)).body.data.session;
    const path = '/' + session.id + '/consumption';
    const read = async () => (await call('get', path, 5).expect(200)).body.data.consumption;
    const confirm = body => call('post', path, 5).send(body);
    await call('get', path, 5).expect(409);
    for (const [version, action] of ['next', 'next', 'complete'].entries()) {
      await call('patch', '/' + session.id, 5).send({ version, action }).expect(200);
    }
    const batch = { userId: users[5].id, name: 'Milk', quantity: 1, unit: 'l' };
    const [later, early] = await PantryItem.create([batch,
      { ...batch, quantity: 50, unit: 'ml', expiryDate: new Date('2099-01-01') },
      { ...batch, unit: 'g' }, { ...batch, expiryDate: new Date('2000-01-01') },
      { ...batch, userId: users[0].id }]);
    await call('get', path, 1).expect(404);
    const first = await read();
    expect(first.rows[0].allocations.map(row => row.amount)).toEqual([50, 0.1]);
    await PantryItem.updateOne({ _id: later.id }, { $inc: { __v: 1 } });
    await confirm({ revision: first.revision, indices: [0] }).expect(409);
    const { revision } = await read();
    await confirm({ revision, indices: [0, 0] }).expect(400);
    await confirm({ revision, indices: [0], quantity: 999 }).expect(400);
    expect((await PantryItem.findById(early.id)).quantity).toBe(50);
    const update = PantryItem.updateOne.bind(PantryItem);
    const interrupted = vi.spyOn(PantryItem, 'updateOne').mockImplementationOnce(update)
      .mockRejectedValueOnce(new Error('Simulated interruption'));
    try {
      await confirm({ revision, indices: [0] }).expect(500);
    } finally { interrupted.mockRestore(); }
    expect((await read()).status).toBe('pending');
    expect((await PantryItem.findById(early.id)).quantity).toBe(0);
    await confirm({ revision }).expect(200);
    await confirm({ revision, indices: [0] }).expect(200);
    expect((await read()).batches.map(row => row.applied)).toEqual([true, true]);
    expect((await PantryItem.findById(later.id)).quantity).toBe(0.9);
  });

  it('logs one owned portion from a completed recipe snapshot and rejects invalid portions', async () => {
    const session = (await start(5).expect(201)).body.data.session;
    const path = '/' + session.id + '/nutrition';
    const portion = { meal: 'lunch', servings: 1.25, date: '2031-04-01' };
    await call('post', path, 5).send(portion).expect(409);
    for (const [version, action] of ['next', 'next', 'complete'].entries()) {
      await call('patch', '/' + session.id, 5).send({ version, action }).expect(200);
    }
    await call('get', path, 1).expect(404);
    await call('post', path, 1).send(portion).expect(404);
    for (const invalid of [{ servings: 4 }, { servings: 0 }, { date: '2031-02-29' }, { perServing: {} }]) {
      await call('post', path, 5).send({ ...portion, ...invalid }).expect(400);
    }
    const preview = (await call('get', path, 5).expect(200)).body.data;
    expect(preview.perServing).toHaveProperty('caloriesKcal');
    expect(await FoodEntry.countDocuments({ cookingSessionId: session.id })).toBe(0);
    await FoodEntry.init();
    const save = () => call('post', path, 5).send(portion).expect(200);
    const entries = await Promise.all([save(), save()]);
    expect(entries[0].body.data.entry).toMatchObject({ ...portion, name: session.title, perServing: preview.perServing });
    expect(entries[1].body.data.entry.id).toBe(entries[0].body.data.entry.id);
    expect(await FoodEntry.countDocuments({ cookingSessionId: session.id })).toBe(1);
    expect((await call('get', path, 5)).body.data.entry.id).toBe(entries[0].body.data.entry.id);
  });

  it('validates input and rejects unpublished or conflicting recipes', async () => {
    for (const fields of [{ servings: 0 }, { servings: 51 }, { step: 3 }, { userId: users[0].id }]) {
      await call('post', '', 2).send({ recipeId: recipe.id, ...fields }).expect(400);
    }
    const draft = await Recipe.create({ ...buildCatalog()[1], source: 'catalog', catalogKey: 'draft-session', status: 'draft' });
    await call('post', '', 2).send({ recipeId: draft.id }).expect(404);
    await UserPreference.create({ userId: users[2].id, allergies: ['Milk'] });
    await start(2).expect(422);
  });

  it('isolates progress, protects against stale updates, and records completion once', async () => {
    const session = (await start().expect(201)).body.data.session;
    expect(session).toMatchObject({ step: 1, version: 0, status: 'active', ingredients: [{ quantity: 150 }] });
    expect(session).not.toHaveProperty('userId');
    const path = '/' + session.id;
    const act = (action, version) => call('patch', path).send({ action, version });
    await call('get', path, 1).expect(404);
    await call('patch', path, 1).send({ action: 'cancel', version: 0 }).expect(404);
    await act('previous', 0).expect(409);
    await act('complete', 0).expect(409);
    await act('pause', 0).expect(200);
    await start().expect(409);
    await act('next', 1).expect(409);
    expect((await call('get', '/current')).body.data.session.status).toBe('paused');
    await act('resume', 1).expect(200);
    const attempts = await Promise.all([act('next', 2), act('next', 2)]);
    expect(attempts.map(row => row.status).sort()).toEqual([200, 409]);
    await act('previous', 3).expect(200);
    await act('next', 4).expect(200);
    await act('next', 5).expect(200);
    await act('next', 6).expect(409);
    const done = (await act('complete', 6).expect(200)).body.data.session;
    expect(done.status).toBe('completed');
    expect((await act('complete', 6).expect(200)).body.data.session).toEqual(done);
    await act('cancel', 7).expect(409);
    expect((await call('get', '/current')).body.data.session).toBeNull();
    const history = await RecipeHistory.find({ userId: users[0].id });
    expect(history.map(row => row.cookedAt.toISOString())).toEqual([done.endedAt]);
  });

  it('allows one open session, keeps a stable recipe snapshot and permits restarting after cancellation', async () => {
    const results = await Promise.all([start(1), start(1)]);
    expect(results.map(row => row.status).sort()).toEqual([201, 409]);
    const session = results.find(row => row.status === 201).body.data.session;
    await Recipe.updateOne({ _id: recipe.id }, { steps: ['Changed'] });
    expect((await call('get', '/current', 1)).body.data.session.steps).toEqual(session.steps);
    await call('patch', '/' + session.id, 1).send({ action: 'cancel', version: 0 }).expect(200);
    expect(await RecipeHistory.countDocuments({ userId: users[1].id })).toBe(0);
    await start(1).expect(201);
  });
});
