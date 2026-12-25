import sharp from 'sharp';
import { AdminEvent } from '../src/models/AdminEvent.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { Recipe } from '../src/models/Recipe.js';
import { PantryItem } from '../src/models/PantryItem.js';
import { expiryWindow } from '../src/services/pantry/pantryService.js';
import { seedCatalog } from '../src/services/recipe/seedCatalog.js';
import { buildCatalog } from '../src/data/recipes/catalog.js';
import { User } from '../src/models/User.js';
import { UserPreference } from '../src/models/UserPreference.js';
import { createRecipeSchema, updateRecipeSchema } from '../src/validators/recipeValidator.js';
import { signAccessToken } from '../src/services/auth/tokenService.js';

const app = createApp({ isTest: true });
const base = '/api/v1/recipes';
const tomato = { name: 'Tamatar', quantity: 2, unit: 'piece', category: 'vegetable' };
const sample = {
  title: 'Tomato & Onion Salad', cuisine: 'Indian', diet: 'vegan', difficulty: 'beginner',
  servings: 2, prepMinutes: 10, cookMinutes: 0, ingredients: [
    tomato, { name: 'Onion', quantity: 1, unit: 'piece', category: 'vegetable', optional: true },
  ],
  steps: ['Chop the tomato.', 'Mix with sliced onion if using.'],
};

describe('Recipe validation', () => {
  it('requires authentication for browsing', async () => {
    await request(app).get(base).expect(401);
    await request(app).get(base + '/matches').expect(401);
  });

  it.each([
    { title: ' ' }, { slug: 'not valid' }, { servings: 0 }, { prepMinutes: -1 }, { steps: [] },
    { steps: [' '] }, { ingredients: [] }, { ingredients: [{ ...tomato, quantity: 0 }] },
    { ingredients: [{ ...tomato, optional: true }] }, { ingredients: [{ ...tomato, unit: 'box' }] },
    { ingredients: [{ ...tomato, normalizedName: 'spoof' }] }, { status: 'hidden' },
    { createdBy: 'other' }, { totalMinutes: 5 }, { allergens: [''] },
  ])('rejects invalid or server-managed fields %o', fields => {
    expect(createRecipeSchema.safeParse({ ...sample, ...fields }).success).toBe(false);
  });

  it('requires editable content in a patch', () => {
    expect(updateRecipeSchema.safeParse({ version: 1 }).success).toBe(false);
    expect(updateRecipeSchema.safeParse({ status: 'published' }).success).toBe(true);
  });

  it('derives normalized ingredients, a slug and total time', async () => {
    const recipe = new Recipe({ ...sample, createdBy: new mongoose.Types.ObjectId() });
    await recipe.validate();
    expect(recipe.slug).toBe('tomato-onion-salad');
    expect(recipe.ingredients[0].normalizedName).toBe('Tomato');
    expect(recipe.totalMinutes).toBe(10);
    expect(recipe.status).toBe('draft');
  });
});

describe.runIf(process.env.RECIPE_MONGO_TEST === '1')('Local MongoDB recipe catalog', () => {
  const dbName = 'fridgechef_recipe_test_' + new mongoose.Types.ObjectId();
  let admin, reader;
  const call = (method, path = '', token = reader) =>
    request(app)[method](base + path).set('Authorization', token);
  const post = fields => call('post', '', admin).send({ ...sample, ...fields });

  async function account(role) {
    const user = await User.create({
      fullName: 'Test Chef', email: role + '@example.com', passwordHash: 'unused-test-fixture', role,
    });
    return 'Bearer ' + signAccessToken({ id: user.id, role }).token;
  }

  beforeAll(async () => {
    await mongoose.connect('mongodb://127.0.0.1:27017/' + dbName, { serverSelectionTimeoutMS: 4000 });
    await Recipe.init();
    admin = await account('admin');
    reader = await account('user');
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

  it('checks roles, identifiers, query limits and bodies', async () => {
    await call('post').send(sample).expect(403);
    await call('get', '/invalid').expect(400);
    await call('get', '?limit=101').expect(400);
    await call('get', '?status=draft').expect(403);
    await post({ prepMinutes: 0, cookMinutes: 0 }).expect(422);
    await post({ createdBy: 'injected' }).expect(422);
    await call('get', '/' + new mongoose.Types.ObjectId()).expect(404);
  });

  it('protects drafts, publishes, edits, unpublishes and deletes a recipe', async () => {
    const { recipe } = (await post({}).expect(201)).body.data;
    const path = '/' + recipe.id;
    const slug = '/slug/' + recipe.slug;
    expect(recipe.version).toBe(0);
    expect(recipe.createdBy).toBeUndefined();
    expect((await call('get')).body.data.recipes).toEqual([]);
    expect((await call('get', '?status=draft', admin)).body.data.recipes[0].id).toBe(recipe.id);
    await call('get', path).expect(404);
    await call('get', slug).expect(404);
    await call('get', path, admin).expect(200);
    await call('patch', path).send({ status: 'published' }).expect(403);
    await call('delete', path).expect(403);
    await post({}).expect(409);
    const patch = fields => call('patch', path, admin).send(fields);
    await patch({ version: 0, status: 'published' }).expect(200);
    await patch({ version: 0, title: 'Stale' }).expect(409);
    await patch({ prepMinutes: 0 }).expect(422);
    await patch({ title: 'New Salad', cookMinutes: 2, ingredients: [{ ...tomato, name: 'Aloo' }] }).expect(200);
    const detail = (await call('get', slug).expect(200)).body.data.recipe;
    expect(detail).toMatchObject({ title: 'New Salad', totalMinutes: 12, slug: recipe.slug, steps: sample.steps });
    expect(detail.ingredients[0].normalizedName).toBe('Potato');
    await patch({ status: 'draft' }).expect(200);
    await call('get', slug).expect(404);
    await call('delete', path, admin).expect(204);
    await call('get', path, admin).expect(404);
  });

  it('stores sanitized photos with versioned edits and protects drafts and editor controls', async () => {
    const png = await sharp({ create: { width: 16, height: 16, channels: 3, background: 'orange' } }).png().toBuffer();
    await call('get', '/editor-options').expect(403);
    expect((await call('get', '/editor-options', admin)).body.data.units).toContain('g');
    const upload = (token, photo) => call('post', '', token).field('recipe', JSON.stringify({ ...sample, title: 'Photo Salad' }))
      .attach('image', photo, 'photo.png');
    await upload(reader, png).expect(403);
    await upload(admin, png.subarray(0, 12)).expect(422);
    const { recipe } = (await upload(admin, png).expect(201)).body.data;
    const path = '/' + recipe.id;
    expect(recipe.imageKey).toMatch(/^upload:/);
    expect(recipe.customPhoto).toBeUndefined();
    await call('get', path + '/photo').expect(404);
    await call('get', path + '/photo', admin).expect('Content-Type', /webp/).expect(200);
    const published = (await call('patch', path, admin).send({ status: 'published', version: 0 }).expect(200)).body.data.recipe;
    const image = await call('get', path + '/photo').query({ key: recipe.imageKey }).expect(200);
    expect((await sharp(image.body).metadata()).format).toBe('webp');
    await call('patch', path, admin).field('recipe', JSON.stringify({ title: 'Stale', version: 0 }))
      .attach('image', png, 'photo.png').expect(409);
    const replaced = await call('patch', path, admin).field('recipe', JSON.stringify({ version: published.version, title: 'New salad image' }))
      .attach('image', png, 'replacement.png').expect(200);
    expect(replaced.body.data.recipe.imageKey).not.toBe(recipe.imageKey);
    await call('get', path + '/photo').query({ key: recipe.imageKey }).expect(404);
    await call('patch', path, admin).send({ version: replaced.body.data.recipe.version, status: 'draft' }).expect(200);
    await call('get', path + '/photo').expect(404);
    await call('patch', path, admin).send({ removePhoto: true }).expect(200);
    await call('get', path + '/photo', admin).expect(404);
    expect(await AdminEvent.countDocuments({ target: recipe.id, action: 'recipe-update' })).toBe(4);
    await call('delete', path, admin).expect(204);
  });

  it('filters published recipes, escapes literal search and paginates compact results', async () => {
    await post({ title: 'Salad A', status: 'published' }).expect(201);
    await post({ title: 'Salad B', status: 'published', prepMinutes: 5 }).expect(201);
    await post({ title: 'Salad C', status: 'published', cuisine: 'Italian' }).expect(201);
    await post({ title: 'Salad D' }).expect(201);
    const query = '?search=tomato&diet=vegan&difficulty=beginner&cuisine=Indian&sort=quickest&limit=1';
    const { recipes, pagination } = (await call('get', query).expect(200)).body.data;
    expect(pagination).toMatchObject({ total: 2, totalPages: 2 });
    expect(recipes[0].title).toBe('Salad B');
    expect(recipes[0].ingredients).toBeUndefined();
    expect(recipes[0].steps).toBeUndefined();
    expect((await call('get', query + '&page=2')).body.data.recipes[0].title).toBe('Salad A');
    expect((await call('get', '?maxMinutes=6')).body.data.pagination.total).toBe(1);
    expect((await call('get', '?search=.*')).body.data.pagination.total).toBe(0);
  });

  it('seeds once, preserves colliding drafts and retains edits across reruns', async () => {
    const total = buildCatalog().length;
    const draft = (await post({ title: 'Paneer Bhurji' }).expect(201)).body.data.recipe;
    const before = await Recipe.countDocuments();
    expect(await seedCatalog()).toEqual({ total, inserted: total - 1, skipped: 1 });
    await call('get', '/slug/paneer-bhurji').expect(404);
    const original = (await call('get', '/slug/masala-omelette').expect(200)).body.data.recipe;
    expect(original).toMatchObject({ source: 'catalog', totalMinutes: 13, version: 0 });
    expect(original.ingredients[0].normalizedName).toBe('Egg');
    expect(original.catalogKey).toBeUndefined();
    const path = '/' + original.id;
    const edited = (await call('patch', path, admin).send({
      slug: 'edited-omelette', title: 'Updated omelette', status: 'draft', version: 0,
    }).expect(200)).body.data.recipe;
    expect(await seedCatalog()).toEqual({ total, inserted: 0, skipped: total });
    expect(await Recipe.countDocuments()).toBe(before + total - 1);
    expect((await call('get', path, admin)).body.data.recipe).toEqual(edited);
    expect((await call('get', '/' + draft.id, admin)).body.data.recipe).toEqual(draft);
    await call('get', '/slug/masala-omelette').expect(404);
    const results = await call('get', '?cuisine=Indian&diet=vegan&maxMinutes=30').expect(200);
    expect(results.body.data.recipes.length).toBeGreaterThan(0);
    for (const route of ['', '/matches', '/recommendations']) {
      const result = await call('get', route + '?search=pyaz').expect(200);
      expect(result.body.data.pagination.total).toBeGreaterThan(0);
    }
  }, 15000);

  it('ranks published recipes before paging using only the current active pantry', async () => {
    for (const query of ['status=draft', 'userId=x', 'minMatch=101', 'readyOnly=no', 'servings=0']) {
      await call('get', '/matches?' + query).expect(400);
    }
    const draft = (await post({ title: 'Fixture Hidden' })).body.data.recipe;
    await call('get', '/' + draft.id + '/match', admin).expect(404);
    await post({ title: 'Fixture Large', status: 'published',
      ingredients: [{ ...tomato, quantity: 4 }] }).expect(201);
    const small = (await post({ title: 'Fixture Small', status: 'published' })).body.data.recipe;
    const userId = (await User.findOne({ role: 'user' }))._id;
    const other = (await User.findOne({ role: 'admin' }))._id;
    const batch = { userId, name: 'Tomato', quantity: 1, unit: 'piece' };
    const { today } = expiryWindow();
    await PantryItem.create([batch, { ...batch, expiryDate: today },
      { ...batch, expiryDate: new Date(today.getTime() - 86400000) },
      { ...batch, archivedAt: new Date() }, { ...batch, userId: other }, { ...batch, quantity: 0 }]);
    const path = '/matches?search=Fixture&limit=1';
    const first = (await call('get', path).expect(200)).body.data;
    expect(first.pagination.total).toBe(2);
    expect(first.matches[0]).toMatchObject({ recipe: { id: small.id }, match: { readyToCook: true } });
    const second = (await call('get', path + '&page=2')).body.data.matches[0];
    expect(second.match).toMatchObject({ quantityCoverage: 50, missing: [{ shortfall: 2 }] });
    for (const filter of ['readyOnly=true', 'minMatch=50']) {
      expect((await call('get', path + '&' + filter)).body.data.pagination.total).toBe(1);
    }
    const detail = '/' + small.id + '/match?servings=4';
    expect((await call('get', detail)).body.data.match.missing[0].available).toBe(2);
    await PantryItem.create({ ...batch, quantity: 2 });
    expect((await call('get', detail)).body.data.match.readyToCook).toBe(true);
    await call('get', '/matches').expect(200);
  });

  it('personalizes before pagination and honors profile changes without affecting matches', async () => {
    const path = '/recommendations?search=Personal';
    await request(app).get(base + path).expect(401);
    await call('get', path + '&userId=someone').expect(400);
    for (const [title, fields] of Object.entries({
      Basic: {}, Preferred: { cuisine: 'Italian' }, Dairy: { allergens: ['Milk'] },
      Long: { prepMinutes: 60 }, Meat: { diet: 'omnivore' }, Hidden: { status: 'draft' },
    })) {
      await post({ title: 'Personal ' + title, status: 'published', ...fields }).expect(201);
    }
    const userId = (await User.findOne({ role: 'user' }))._id;
    await UserPreference.create({ userId, dietaryPreference: 'vegetarian', preferredCuisines: ['Italian'],
      allergies: ['Dairy'], defaultServings: 3 });
    const data = (await call('get', path + '&limit=1').expect(200)).body.data;
    expect(data.personalized).toBe(true);
    expect(data.pagination.total).toBe(2);
    expect(data.recommendations[0]).toMatchObject({ recipe: { title: 'Personal Preferred' },
      match: { servings: 3 }, recommendation: { reasons: expect.arrayContaining(['preferred_cuisine']) } });
    const fallback = (await call('get', path, admin)).body.data;
    expect(fallback).toMatchObject({ personalized: false, pagination: { total: 5 } });
    expect((await call('get', path + '&servings=1')).body.data.recommendations[0].match.servings).toBe(1);
    await UserPreference.updateOne({ userId }, { excludedIngredients: ['Pyaz'] });
    expect((await call('get', path)).body.data.recommendations).toEqual([]);
    const check = '/' + data.recommendations[0].recipe.id + '/compatibility';
    await request(app).get(base + check).expect(401);
    expect((await call('get', check).expect(200)).body.data).toMatchObject({
      status: 'conflict', conflicts: [{ type: 'excluded_ingredient', name: 'Onion', optional: true }],
    });
    expect((await call('get', check, admin)).body.data).toMatchObject({ status: 'no_profile', conflicts: [] });
    const hidden = await Recipe.findOne({ title: 'Personal Hidden' });
    await call('get', '/' + hidden.id + '/compatibility', admin).expect(404);
    expect((await call('get', '/matches?search=Personal')).body.data.pagination.total).toBe(5);
    await call('get', '/recommendations').expect(200);
  });

  it('keeps bookmarks private, idempotent, searchable and limited to published recipes', async () => {
    const create = async title => (await post({ title, status: 'published' }).expect(201)).body.data.recipe;
    const a = await create('Bookmark One');
    const b = await create('Bookmark Two');
    const path = '/' + a.id + '/saved';
    await request(app).put(base + path).expect(401);
    await request(app).get(base + '/saved').expect(401);
    await call('put', '/invalid/saved').expect(400);
    await call('put', path).expect(200);
    await call('put', path).expect(200);
    await call('put', '/' + b.id + '/saved').expect(200);
    expect((await call('get', '/saved?limit=1')).body.data.pagination).toMatchObject({ total: 2, totalPages: 2 });
    expect((await call('get', '/saved', admin)).body.data.saved).toEqual([]);
    await call('delete', path, admin).expect(200);
    for (const route of ['/saved', '/matches']) {
      const data = (await call('get', route + '?search=Bookmark%20One&diet=vegan').expect(200)).body.data;
      expect(data.saved ?? data.matches).toMatchObject([{ saved: true, recipe: { id: a.id } }]);
    }
    await call('delete', path).expect(200);
    await call('delete', path).expect(200);
    expect((await call('get', '/saved')).body.data.pagination.total).toBe(1);
    await call('put', path).expect(200);
    await call('patch', '/' + a.id, admin).send({ status: 'draft' }).expect(200);
    await call('put', path).expect(404);
    expect((await call('get', '/saved')).body.data.pagination.total).toBe(1);
    await call('delete', '/' + b.id, admin).expect(204);
    expect((await call('get', '/saved')).body.data.saved).toEqual([]);
  });

  it('isolates history and reviews, updates averages and hides drafts', async () => {
    const { id } = (await post({ title: 'Review Fixture', status: 'published' })).body.data.recipe;
    const path = '/' + id;
    const reviews = path + '/reviews';
    const mine = reviews + '/me';
    const viewed = '/history?event=viewed';
    await request(app).get(base + reviews).expect(401);
    await request(app).delete(base + '/history').expect(401);
    await call('put', path + '/history').send({ event: 'invalid' }).expect(422);
    for (const event of ['viewed', 'viewed', 'cooked']) {
      await call('put', path + '/history').send({ event }).expect(204);
    }
    expect((await call('get', viewed, admin)).body.data.history).toEqual([]);
    expect((await call('get', viewed)).body.data.history).toHaveLength(1);
    expect((await call('get', '/history?event=cooked')).body.data.history[0].recipe.id).toBe(id);
    for (const rating of [0, 2.5, 6]) await call('put', mine).send({ rating }).expect(422);
    await call('put', mine).send({ rating: 2, userId: 'spoof' }).expect(422);
    await call('put', mine).send({ rating: 2, comment: 'x'.repeat(1001) }).expect(422);
    await call('put', mine).send({ rating: 3 }).expect(200);
    await call('put', mine).send({ rating: 4, comment: ' Nice ' }).expect(200);
    const result = (await call('put', mine, admin).send({ rating: 5 }).expect(200)).body.data;
    expect(result.rating).toEqual({ count: 2, average: 4.5 });
    expect(result.reviews.find(row => !row.own)).toEqual({
      id: expect.any(String), reported: false, rating: 4, comment: 'Nice', updatedAt: expect.any(String), own: false,
    });
    expect((await call('get', viewed)).body.data.history[0].rating).toEqual(result.rating);
    await call('delete', '/history').expect(204);
    expect((await call('get', viewed)).body.data.history).toEqual([]);
    expect((await call('delete', mine)).body.data.rating).toEqual({ count: 1, average: 5 });
    expect((await call('get', reviews, admin)).body.data.mine.rating).toBe(5);
    await call('patch', path, admin).send({ status: 'draft' }).expect(200);
    await call('get', reviews).expect(404);
    await call('put', path + '/history').send({ event: 'viewed' }).expect(404);
    await call('put', mine).send({ rating: 2 }).expect(404);
  });

  it('reports anonymous reviews and guards moderation, visibility, ratings and audit history', async () => {
    const { id } = (await post({ title: 'Moderation Test', status: 'published' })).body.data.recipe;
    const path = '/' + id + '/reviews';
    const queue = '/api/v1/admin/reviews';
    const read = async token => (await call('get', path, token).expect(200)).body.data;
    await call('put', path + '/me').send({ rating: 2, comment: 'Example' }).expect(200);
    const row = (await read(admin)).reviews[0];
    const flag = (token, reason = 'spam') => call('post', path + '/' + row.id + '/report', token)
      .send({ reason, updatedAt: row.updatedAt });
    await flag(reader).expect(409);
    await flag(admin, 'bad').expect(422);
    await flag(admin).expect(204);
    await flag(admin).expect(409);
    expect((await read(admin)).reviews[0].reported).toBe(true);
    const list = async (filter = 'reported') => (await request(app).get(queue)
      .query({ filter, rating: 2, search: 'Moderation Test' }).set('Authorization', admin).expect(200)).body.data.reviews;
    await request(app).get(queue).expect(401);
    await request(app).get(queue).set('Authorization', reader).expect(403);
    const [entry] = await list();
    expect(entry.reports).toEqual(['spam']);
    expect(JSON.stringify(entry)).not.toMatch(/userId|reporter|email/);
    const act = (action, revision, token = admin) => request(app).post(queue + '/' + row.id)
      .set('Authorization', token).send({ action, revision });
    await act('hide', entry.revision, reader).expect(403);
    await act('dismiss', entry.revision).expect(200);
    expect(await list()).toEqual([]);
    await flag(admin).expect(204);
    await act('hide', entry.revision).expect(409);
    await act('hide', (await list())[0].revision).expect(200);
    expect(await read(admin)).toMatchObject({ reviews: [], rating: { count: 0, average: null } });
    expect((await read(reader)).mine.hidden).toBe(true);
    const hidden = (await list('hidden'))[0];
    await call('put', path + '/me').send({ rating: 2, comment: 'Changed' }).expect(200);
    await act('restore', hidden.revision).expect(409);
    expect((await read(admin)).reviews).toEqual([]);
    await act('restore', (await list('hidden'))[0].revision).expect(200);
    expect((await read(admin)).rating).toEqual({ count: 1, average: 2 });
    await act('delete', (await list('visible'))[0].revision).expect(200);
    expect((await read(reader)).mine).toBeNull();
    expect(await mongoose.model('AdminEvent').countDocuments({ target: row.id, outcome: 'allowed' })).toBe(4);
    await call('delete', '/' + id, admin).expect(204);
  });

  it('paginates reviews without exposing identities and clears activity after recipe deletion', async () => {
    const { id } = (await post({ title: 'Review Pages', status: 'published' })).body.data.recipe;
    const path = '/' + id;
    const url = path + '/reviews';
    for (let i = 1; i <= 6; i++) {
      const user = await User.create({ fullName: 'Test Cook', email: 'cook' + i + '@example.org', passwordHash: 'unused' });
      const token = 'Bearer ' + signAccessToken({ id: user.id, role: 'user' }).token;
      await call('put', url + '/me', token).send({ rating: 4, comment: 'Comment ' + i }).expect(200);
    }
    const first = (await call('get', url)).body.data;
    const second = (await call('get', url + '?page=2')).body.data;
    expect(first).toMatchObject({ mine: null, totalPages: 2, rating: { count: 6, average: 4 } });
    expect(first.reviews).toHaveLength(5);
    expect(second.reviews).toHaveLength(1);
    expect(new Set([...first.reviews, ...second.reviews].map(r => r.comment)).size).toBe(6);
    await call('get', url + '?page=0').expect(400);
    await call('put', path + '/history').send({ event: 'viewed' }).expect(204);
    await call('delete', path, admin).expect(204);
    await call('get', url).expect(404);
    for (const model of ['RecipeReview', 'RecipeHistory']) {
      expect(await mongoose.model(model).countDocuments({ recipeId: id })).toBe(0);
    }
  });
});
