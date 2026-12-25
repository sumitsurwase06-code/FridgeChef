import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { User } from '../src/models/User.js';
import { PlannedMeal } from '../src/models/PlannedMeal.js';
import { Recipe } from '../src/models/Recipe.js';
import { buildCatalog } from '../src/data/recipes/catalog.js';
import { PantryItem } from '../src/models/PantryItem.js';
import { MAX_ITEMS } from '../src/models/ShoppingList.js';
import { signAccessToken } from '../src/services/auth/tokenService.js';

const app = createApp({ isTest: true });
const base = '/api/v1/shopping-lists';
const rice = { name: 'Rice', quantity: 1.5, unit: 'kg', category: 'grain' };
const distinctItems = count => Array.from({ length: count }, (_, index) => ({ ...milk, name: 'Item ' + index }));
const milk = { name: 'Milk', quantity: 1, unit: 'l' };

it('requires authentication before list or item access', async () => {
  for (const [method, path] of [['post', '/from-recipe'], ['post', '/from-plan'], ['get', '/from-plan/preview'],
    ['post', '/pantry-preview'], ['post', '/list/transfer']]) {
    await request(app)[method](base + path).expect(401);
  }
  for (const method of ['get', 'post']) await request(app)[method](base).expect(401);
  for (const method of ['patch', 'delete']) await request(app)[method](base + '/list/items/item').expect(401);
});

describe.runIf(process.env.PANTRY_MONGO_TEST === '1')('Shopping lists', () => {
  const db = 'fridgechef_shopping_test_' + new mongoose.Types.ObjectId();
  let owner, other;
  const call = (method, path = '', token = owner) => request(app)[method](base + path)
    .set('Authorization', token).expect('Cache-Control', /no-store/);
  const create = async items => (await call('post').send({ name: ' Weekly shop ', items }).expect(201)).body.data.list;

  beforeAll(async () => {
    await mongoose.connect('mongodb://127.0.0.1:27017/' + db, { serverSelectionTimeoutMS: 5000 });
    const users = await User.create(['alice', 'bob'].map(name => ({
      fullName: name, email: name + '@example.com', passwordHash: 'unused',
    })));
    [owner, other] = users.map(user => 'Bearer ' + signAccessToken({ id: user.id, role: user.role }).token);
  }, 15000);
  afterAll(async () => {
    try {
      if (mongoose.connection.name === db && mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase();
    } finally {
      await mongoose.disconnect();
    }
  });

  it('creates, renames, checks, unchecks and clears purchases independently of the pantry', async () => {
    const list = await create();
    expect(list).toMatchObject({ name: 'Weekly shop', items: [], remaining: 0 });
    expect(list).not.toHaveProperty('userId');
    const path = '/' + list.id;
    await call('patch', path).send({ name: 'Groceries' }).expect(200);
    const add = item => call('post', path + '/items').send(item).expect(201);
    await Promise.all([add(rice), add(milk)]);
    const saved = (await call('get', path).expect(200)).body.data.list;
    expect(saved).toMatchObject({ name: 'Groceries', total: 2, remaining: 2 });
    const itemPath = path + '/items/' + saved.items.find(item => item.name === 'Rice').id;
    const updated = (await call('patch', itemPath).send({ purchased: true, notes: ' Brown ', quantity: 2 }).expect(200)).body.data.list;
    expect(updated.items.find(item => item.purchased)).toMatchObject({ notes: 'Brown', quantity: 2, unit: 'kg' });
    const summary = (await call('get').query({ limit: 1 }).expect(200)).body.data.lists[0];
    expect(summary).toMatchObject({ id: list.id, total: 2, purchased: 1, remaining: 1 });
    expect(summary).not.toHaveProperty('items');
    await call('patch', itemPath).send({ purchased: false }).expect(200);
    const clear = () => call('delete', path + '/items/purchased').expect(200);
    expect((await clear()).body.data.list.remaining).toBe(2);
    await call('patch', itemPath).send({ purchased: true }).expect(200);
    const remaining = (await clear()).body.data.list;
    expect(remaining.items).toEqual([expect.objectContaining(milk)]);
    await call('delete', itemPath).expect(404);
    await call('delete', path + '/items/' + remaining.items[0].id).expect(200);
    await call('delete', path).expect(204);
    await call('get', path).expect(404);
    expect(await PantryItem.countDocuments()).toBe(0);
  });

  it('transfers only reviewed purchases once, preserving batch data and protecting ownership', async () => {
    const list = await create([{ ...milk, purchased: true, notes: 'Fresh' }, rice, { ...milk, purchased: true }]);
    const path = '/' + list.id + '/transfer';
    const [first, unchecked, last] = list.items;
    const body = { itemIds: [first.id], revision: list.revision, storageLocation: 'refrigerator' };
    await call('post', path, other).send(body).expect(404);
    await call('post', path).send({ ...body, revision: 99 }).expect(409);
    await call('post', path).send({ ...body, itemIds: [first.id, unchecked.id] }).expect(409);
    await call('post', path).send({ ...body, itemIds: [first.id, first.id] }).expect(400);
    expect(await PantryItem.countDocuments({ source: 'shopping' })).toBe(0);
    const saved = (await call('post', path).send(body).expect(200)).body.data.list;
    expect(saved.items[0].transferred).toBe(true);
    expect(saved.items[2].transferred).toBeFalsy();
    await call('post', path).send(body).expect(200);
    await call('patch', '/' + list.id + '/items/' + first.id).send({ purchased: false }).expect(404);
    const batch = await PantryItem.findById(first.id).lean();
    expect(batch).toMatchObject({ ...milk, category: 'dairy', source: 'shopping', notes: 'Fresh',
      storageLocation: 'refrigerator', normalizedName: 'Milk', __v: 0 });
    const next = { ...body, itemIds: [last.id], revision: saved.revision };
    const attempts = await Promise.all([call('post', path).send(next), call('post', path).send(next)]);
    expect(attempts.some(result => result.status === 200)).toBe(true);
    expect(await PantryItem.countDocuments({ source: 'shopping' })).toBe(2);
    await call('delete', '/' + list.id + '/items/purchased').expect(200);
    expect(await PantryItem.countDocuments({ source: 'shopping' })).toBe(2);
  });

  it('resumes a partially written transfer without restoring consumed stock or changing storage', async () => {
    const list = await create(['Apple', 'Pear'].map(name => ({ name, unit: 'piece', quantity: 4, purchased: true })));
    const itemIds = list.items.map(row => row.id);
    const path = '/' + list.id + '/transfer';
    const body = { revision: list.revision, itemIds, storageLocation: 'refrigerator' };
    const write = PantryItem.bulkWrite.bind(PantryItem);
    const interrupted = vi.spyOn(PantryItem, 'bulkWrite').mockImplementationOnce(async operations => {
      await write(operations.slice(0, 1));
      throw new Error('Simulated interrupted shopping transfer');
    });
    try {
      await call('post', path).send(body).expect(500);
    } finally {
      interrupted.mockRestore();
    }
    const batches = { _id: { $in: itemIds } };
    expect(await PantryItem.countDocuments(batches)).toBe(1);
    await PantryItem.updateOne({ _id: itemIds[0] }, { $inc: { quantity: -1, __v: 1 } });
    await call('post', path).send(body).expect(409);
    const pending = (await call('get', '/' + list.id).expect(200)).body.data.list;
    expect(pending.items.every(row => row.transferLocation === 'refrigerator' && !row.transferred)).toBe(true);
    const retry = { ...body, revision: pending.revision, storageLocation: 'freezer' };
    const complete = (await call('post', path).send(retry).expect(200)).body.data.list;
    expect(complete.items.every(row => row.transferred)).toBe(true);
    await call('post', path).send(retry).expect(200);
    const stock = await PantryItem.find(batches).sort({ name: 1 }).lean();
    expect(stock).toMatchObject([
      { name: 'Apple', quantity: 3, storageLocation: 'refrigerator', __v: 1 },
      { name: 'Pear', quantity: 4, storageLocation: 'refrigerator', __v: 0 },
    ]);
  });

  it('keeps other accounts out of every list operation', async () => {
    const list = await create([rice]);
    const path = '/' + list.id;
    const itemPath = path + '/items/' + list.items[0].id;
    expect((await call('get', '', other)).body.data.lists).toEqual([]);
    await call('get', path, other).expect(404);
    await call('patch', path, other).send({ name: 'Changed' }).expect(404);
    await call('post', path + '/items', other).send(milk).expect(404);
    await call('patch', itemPath, other).send({ purchased: true }).expect(404);
    for (const url of [itemPath, path + '/items/purchased', path]) await call('delete', url, other).expect(404);
    expect((await call('get', path)).body.data.list).toEqual(list);
  });

  it('groups catalog names and aliases automatically while respecting explicit categories', async () => {
    const list = await create([milk, { ...milk, name: 'TAMATAR', unit: 'piece' },
      { ...milk, name: 'Apple', category: 'other' }, { ...milk, name: 'Custom blend' }]);
    expect(list.items.map(row => row.category)).toEqual(['dairy', 'vegetable', 'other', 'other']);
    const path = '/' + list.id + '/items';
    const added = (await call('post', path).send({ name: 'rice', quantity: 1, unit: 'kg' }).expect(201)).body.data.list;
    expect(added.items.at(-1).category).toBe('grain');
    await call('patch', path + '/' + added.items[0].id).send({ category: 'beverage' }).expect(200);
    const saved = (await call('get', '/' + list.id)).body.data.list;
    expect(saved.items[0].category).toBe('beverage');
  });

  it('rejects invalid fields, quantities, units and empty edits', async () => {
    const list = await create([milk]);
    const path = '/' + list.id + '/items';
    await call('get', '/bad-id').expect(400);
    await call('get').query({ limit: 101 }).expect(400);
    await call('post').send({ name: 'Cart', userId: list.id }).expect(400);
    for (const fields of [{ quantity: 0 }, { quantity: -1 }, { unit: 'box' }, { name: ' ' },
      { category: 'invalid' }, { purchased: 'yes' }, { _id: list.id }]) {
      await call('post', path).send({ ...rice, ...fields }).expect(400);
    }
    await call('patch', path + '/' + list.items[0].id).send({}).expect(400);
  });

  it('imports published ingredients at the chosen scale and rejects invalid batches atomically', async () => {
    const recipe = await Recipe.create({ ...buildCatalog()[0], source: 'catalog', catalogKey: 'shopping-fixture',
      status: 'draft', servings: 2, ingredients: [
        { name: 'Rice', quantity: 100, category: 'grain', unit: 'g', notes: 'Rinsed' },
        { name: 'Tomato', quantity: 1, unit: 'piece', category: 'vegetable', optional: true },
      ] });
    const path = '/from-recipe';
    const body = { recipeId: recipe.id, version: recipe.__v, servings: 3, indices: [0], name: 'Dinner' };
    await request(app).post(base + path).expect(401);
    await call('post', path).send(body).expect(404);
    recipe.status = 'published';
    await recipe.save();
    body.version = recipe.__v;
    const { list } = (await call('post', path).send(body).expect(201)).body.data;
    expect(list.items).toMatchObject([{ name: 'Rice', quantity: 150, unit: 'g', notes: 'Rinsed' }]);
    const append = { ...body, name: undefined, listId: list.id, indices: [1] };
    await call('post', path, other).send(append).expect(404);
    await call('post', path).send({ ...append, version: body.version + 1 }).expect(409);
    for (const invalid of [{ indices: [0, 0] }, { indices: [2] }, { items: [milk] }, { name: 'Both' }]) {
      await call('post', path).send({ ...append, ...invalid }).expect(400);
    }
    const updated = (await call('post', path).send(append).expect(200)).body.data.list;
    expect(updated.items).toMatchObject([{ name: 'Rice' }, { name: 'Tomato', quantity: 1.5 }]);
    const full = await create(distinctItems(MAX_ITEMS - 1));
    await call('post', path).send({ ...append, listId: full.id, indices: [0, 1] }).expect(409);
    expect((await call('get', '/' + full.id)).body.data.list.total).toBe(MAX_ITEMS - 1);
  });

  it('shops by day or week using only current, owned meals and their saved servings', async () => {
    const recipe = await Recipe.create({ ...buildCatalog()[1], source: 'catalog', catalogKey: 'plan-fixture',
      status: 'published', servings: 2, ingredients: [
        { name: 'Rice', quantity: 100, category: 'grain', unit: 'g' },
        { name: 'Tomato', quantity: 1, unit: 'piece', category: 'vegetable', optional: true },
      ] });
    const user = await User.findOne({ email: 'alice@example.com' });
    const start = '2040-12-31';
    const meal = { userId: user.id, recipeId: recipe.id, date: start, meal: 'lunch', servings: 1 };
    const first = await PlannedMeal.create(meal);
    await PlannedMeal.create({ ...meal, date: '2041-01-06', servings: 4 });
    await PlannedMeal.create({ ...meal, date: '2041-01-07' });
    const path = '/from-plan';
    const preview = async (days, token) => (await call('get', path + '/preview', token).query({ start, days }).expect(200)).body.data;
    expect((await preview(7, other)).ingredients).toEqual([]);
    expect((await preview(1)).ingredients).toHaveLength(2);
    const week = await preview(7);
    expect(week.ingredients.map(row => row.quantity)).toEqual([50, 0.5, 200, 2]);
    expect(week.ingredients[1].optional).toBe(true);
    const body = { start, days: 7, revision: week.revision, indices: [0, 2], name: 'Week' };
    await call('post', path, other).send(body).expect(409);
    await call('post', path).send({ ...body, indices: [4] }).expect(400);
    await call('post', path).send({ ...body, indices: [1, 1] }).expect(400);
    const list = (await call('post', path).send(body).expect(201)).body.data.list;
    expect(list.items.map(row => row.quantity)).toEqual([250]);
    const append = { ...body, name: undefined, listId: list.id, indices: [1] };
    await call('post', path).send(append).expect(200);
    await PlannedMeal.updateOne({ _id: first.id }, { servings: 3 });
    await call('post', path).send(append).expect(409);
    expect((await call('get', '/' + list.id)).body.data.list.total).toBe(2);
    const stock = { userId: user.id, name: 'Rice', normalizedName: 'rice', unit: 'g', quantity: 25 };
    const bob = await User.findOne({ email: 'bob@example.com' });
    const [batch] = await PantryItem.create([stock, { ...stock, unit: 'kg', quantity: 0.1 },
      { ...stock, userId: bob.id }, { ...stock, expiryDate: new Date('2000-01-01') },
      { ...stock, archivedAt: new Date() }, { ...stock, unit: 'cup' }]);
    const check = async (request, token = owner) =>
      (await call('post', '/pantry-preview', token).send(request).expect(200)).body.data;
    await PlannedMeal.updateOne({ _id: first.id }, { servings: 1 });
    const current = await preview(7);
    const selected = { start, days: 7, revision: current.revision, indices: [0, 2] };
    const net = await check(selected);
    // The first meal uses 50 g of 125 g, leaving 75 g for the 200 g meal.
    expect(net.quantities).toEqual([0, 125]);
    expect((await check({ ...selected, indices: [2] })).quantities).toEqual([75]);
    const saved = (await call('post', path).send({ ...selected, pantryRevision: net.pantryRevision, name: 'Net' }).expect(201)).body.data.list;
    expect(saved.items).toMatchObject([{ name: 'Rice', quantity: 125, unit: 'g' }]);
    expect((await PantryItem.findById(batch.id)).quantity).toBe(25);
    const single = { recipeId: recipe.id, version: recipe.__v, servings: 2, indices: [0] };
    expect((await check(single, other)).quantities).toEqual([75]);
    const covered = await check(single);
    expect(covered.quantities).toEqual([0]);
    await call('post', '/from-recipe').send({ ...single, pantryRevision: covered.pantryRevision, name: 'Empty' }).expect(400);
    await PantryItem.updateOne({ _id: batch.id }, { quantity: 10 });
    await call('post', path).send({ ...selected, pantryRevision: net.pantryRevision, listId: saved.id }).expect(409);
    const larger = { ...single, servings: 4 };
    const partial = await check(larger);
    const updated = (await call('post', '/from-recipe').send({ ...larger, pantryRevision: partial.pantryRevision,
      listId: saved.id }).expect(200)).body.data.list;
    expect(updated.items.map(row => row.quantity)).toEqual([215]);
    const combined = await check({ ...larger, listId: saved.id, subtract: false });
    expect(combined.totals).toEqual([{ name: 'Rice', unit: 'g', quantity: 415 }]);
    await call('post', '/pantry-preview', other).send({ ...larger, listId: saved.id }).expect(404);
    await Recipe.updateOne({ _id: recipe.id }, { status: 'draft' });
    expect((await preview(7)).skipped).toBe(2);
  });

  it('combines compatible aliases, preserves notes, and leaves purchased and incompatible rows alone', async () => {
    const tomato = { name: 'Tomato', quantity: 1, unit: 'kg', notes: 'Ripe' };
    const list = await create([{ ...tomato, purchased: true }, tomato,
      { name: 'Tamatar', quantity: 250, unit: 'g', notes: 'Local' },
      { ...tomato, unit: 'piece' }, milk, { ...milk, unit: 'cup' }]);
    expect(list.items).toMatchObject([{ purchased: true, quantity: 1 },
      { name: 'Tomato', quantity: 1.25, unit: 'kg', notes: 'Ripe\nLocal' },
      { unit: 'piece', quantity: 1 }, { name: 'Milk', quantity: 1.24, unit: 'l' }]);
    const add = () => call('post', '/' + list.id + '/items').send({ ...tomato, name: 'TOMATOES' }).expect(201);
    await Promise.all([add(), add()]);
    const saved = (await call('get', '/' + list.id)).body.data.list;
    expect(saved.total).toBe(4);
    expect(saved.items[1]).toMatchObject({ id: list.items[1].id, quantity: 3.25, notes: 'Ripe\nLocal' });
  });

  it('enforces the capacity atomically under concurrent additions', async () => {
    const list = await create(distinctItems(MAX_ITEMS - 1));
    const add = item => call('post', '/' + list.id + '/items').send(item);
    const attempts = await Promise.all([add(rice), add(milk)]);
    expect(attempts.map(row => row.status).sort()).toEqual([201, 409]);
    await add({ ...milk, name: 'Item 0' }).expect(201);
    expect((await call('get', '/' + list.id)).body.data.list.total).toBe(MAX_ITEMS);
  });
});
