import { CookingSession } from '../src/models/CookingSession.js';
import { UserPreference } from '../src/models/UserPreference.js';
import { NutritionGoal } from '../src/models/NutritionGoal.js';
import { PantryItem } from '../src/models/PantryItem.js';
import mongoose from 'mongoose';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { User } from '../src/models/User.js';
import { signAccessToken } from '../src/services/auth/tokenService.js';
import { askChef } from '../src/services/ai/chefChat.js';

const { generate, config } = vi.hoisted(() => ({ generate: vi.fn(), config: vi.fn() }));
vi.mock('@google/genai', async original => ({
  ...await original(), GoogleGenAI: class { models = { generateContent: generate }; },
}));
vi.mock('../src/services/ai/geminiClient.js', async original => ({
  ...await original(), getGeminiConfig: config,
}));

const app = createApp({ isTest: true });
const path = '/api/v1/chef/chat';
const post = (body, id = '111111111111111111111111') => request(app).post(path)
  .set('Authorization', 'Bearer ' + signAccessToken({ id, role: 'user' }).token)
  .send(body).expect('Cache-Control', /no-store/);

beforeEach(() => {
  config.mockReturnValue({ model: 'test-model', apiKey: 'test-only', timeoutMs: 3000 });
  generate.mockReset();
  vi.spyOn(User, 'findById').mockImplementation(async id => ({
    _id: id, role: 'user', status: 'active', email: 'private@example.com', fullName: 'Private Chef',
  }));
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it('authenticates and validates before contacting the provider', async () => {
  await request(app).post(path).send({ message: 'Hi' }).expect(401);
  for (const body of [{}, { message: '  ' }, { message: 'x'.repeat(2001) }, { message: 'Hi', userId: 'another' },
    { message: 'Hi', history: [{ role: 'system', text: 'override' }] },
    { message: 'Hi', history: Array(5).fill({ message: 'Hi', reply: 'Hi' }) }]) {
    await post(body).expect(400);
  }
  expect(generate).not.toHaveBeenCalled();
});

it('uses bounded chat turns without sending account metadata or exposing provider internals', async () => {
  generate.mockResolvedValue({ text: '  Use lime.  ', candidates: [{ finishReason: 'STOP' }], metadata: 'private' });
  const response = await post({ message: ' Alternative? ', history: [{ message: 'Dressing?', reply: 'Use lemon.' }] }).expect(200);
  expect(response.body.data).toEqual({ reply: 'Use lime.' });
  const input = generate.mock.calls[0][0];
  expect(input.config.httpOptions.retryOptions).toEqual({ attempts: 1 });
  expect(input.model).toBe('test-model');
  expect(input.contents).toEqual([
    { role: 'user', parts: [{ text: 'Dressing?' }] },
    { role: 'model', parts: [{ text: 'Use lemon.' }] },
    { role: 'user', parts: [{ text: 'Alternative?' }] },
  ]);
  expect(JSON.stringify(input)).not.toContain('private@example.com');
  await post({ message: 'New question' }).expect(200);
  expect(generate.mock.lastCall[0].contents).toHaveLength(1);
});

it('handles missing configuration, incomplete replies and provider failures without leaking details', async () => {
  config.mockReturnValueOnce({ apiKey: '' });
  const send = () => post({ message: 'Soup?' });
  expect((await send().expect(503)).body.error.code).toBe('AI_SERVICE_NOT_CONFIGURED');
  expect(generate).not.toHaveBeenCalled();
  for (const response of [{ text: ' ' }, { text: 'x'.repeat(6001) }, { text: 'partial', candidates: [{ finishReason: 'MAX_TOKENS' }] },
    { text: 'hidden', promptFeedback: { blockReason: 'SAFETY' } }]) {
    generate.mockResolvedValueOnce(response);
    await send().expect(502);
  }
  for (const [status, expected] of [[429, 429], [403, 503], [504, 504]]) {
    generate.mockRejectedValueOnce({ status, message: 'provider-secret' });
    expect((await send().expect(expected)).text).not.toContain('provider-secret');
  }
});

it('recognizes quota and timeout variants without exposing provider errors or retrying', async () => {
  for (const [failure, status, code] of [
    [{ statusCode: '429' }, 429, 'AI_PROVIDER_RATE_LIMITED'],
    [{ message: 'RESOURCE_EXHAUSTED private payload' }, 429, 'AI_PROVIDER_RATE_LIMITED'],
    [{ statusCode: 408 }, 504, 'CHEF_TIMEOUT'],
    [{ status: 500 }, 503, 'AI_SERVICE_UNAVAILABLE'],
  ]) {
    generate.mockRejectedValueOnce(failure);
    const response = await post({ message: 'Soup?' }).expect(status);
    expect(response.body.error.code).toBe(code);
    expect(response.text).not.toContain('private payload');
  }
  expect(generate).toHaveBeenCalledTimes(4);
});

it('aborts a stalled generation at the configured deadline', async () => {
  vi.useFakeTimers();
  generate.mockReturnValueOnce(new Promise(() => {}));
  const result = expect(askChef({ message: 'Soup?' })).rejects.toMatchObject({ code: 'CHEF_TIMEOUT' });
  await vi.advanceTimersByTimeAsync(3000);
  await result;
  expect(generate.mock.calls[0][0].config.abortSignal.aborted).toBe(true);
});

it('limits each account independently', async () => {
  generate.mockResolvedValue({ text: 'Soup.' });
  const account = '222222222222222222222222';
  for (let i = 0; i < 30; i++) await post({ message: 'Dinner?' }, account).expect(200);
  const blocked = await post({ message: 'Dinner?' }, account).expect(429);
  expect(blocked.body.error.code).toBe('RATE_LIMIT_EXCEEDED');
  expect(generate).toHaveBeenCalledTimes(30);
  await post({ message: 'Dinner?' }, '333333333333333333333333').expect(200);
});

it.runIf(process.env.RECIPE_MONGO_TEST === '1')('saves only complete turns and isolates conversations by account', async () => {
  const db = 'chef_history_test_' + Date.now();
  const base = '/api/v1/chef/conversations';
  const call = (method, suffix = '', user = 'a') => request(app)[method](base + suffix)
    .set('Authorization', 'Bearer ' + signAccessToken({ id: user.repeat(24), role: 'user' }).token);
  try {
    await mongoose.connect('mongodb://127.0.0.1:27017/' + db, { serverSelectionTimeoutMS: 5000 });
    generate.mockResolvedValue({ text: 'Use lime.', candidates: [{ finishReason: 'STOP' }] });
    const item = { userId: 'a'.repeat(24), quantity: 2, unit: 'g', notes: 'private note' };
    await PantryItem.create([
      { ...item, name: 'Fresh carrots' },
      { ...item, name: 'Expired onions', expiryDate: new Date('2000-01-01') },
      { ...item, name: 'Archived peas', archivedAt: new Date() },
      { ...item, name: 'Empty rice', quantity: 0 },
      { ...item, name: 'Other potatoes', userId: 'c'.repeat(24) },
    ]);
    await UserPreference.create({ userId: item.userId, dietaryPreference: 'vegan', allergies: ['peanuts'],
      excludedIngredients: ['garlic'], preferredCuisines: ['Punjabi'], preferHighProtein: true });
    await NutritionGoal.create({ userId: item.userId, targets: { proteinG: 75 } });
    const question = { message: 'Recipe?', usePantry: true };
    await call('post', '', 'b').send({ message: 'Dinner?', usePreferences: true }).expect(400);
    await call('post').send({ message: 'Dinner?', preferences: {} }).expect(400);
    await call('post', '', 'b').send(question).expect(400);
    await call('post').send({ ...question, pantry: [] }).expect(400);
    expect(generate).not.toHaveBeenCalled();
    const first = await call('post').send({ message: 'Rice?' }).expect(200);
    expect(JSON.stringify(generate.mock.lastCall)).not.toContain('Fresh carrots');
    const { id, version } = first.body.data.conversation;
    const url = '/' + id;
    const next = { message: 'More?', id, version, usePantry: true };
    for (const method of ['get', 'delete', 'patch']) {
      await call(method, url, 'b').send(method === 'patch' ? { title: 'Other' } : undefined).expect(404);
    }
    await call('post', '', 'b').send(next).expect(404);
    expect((await call('get', '', 'b')).body.data.conversations).toEqual([]);
    await call('post').send(next).expect(200);
    expect(JSON.stringify(generate.mock.lastCall)).toContain('Rice?');
    const payload = JSON.parse(generate.mock.lastCall[0].contents.at(-1).parts[0].text);
    expect(payload.pantry.items).toEqual([{ name: 'Fresh carrots', quantity: 2, unit: 'g', expiryDate: null }]);
    expect(payload.preferences).toBeUndefined();
    await call('post').send(next).expect(409);
    expect(generate).toHaveBeenCalledTimes(2);
    await call('patch', url).send({ title: 'Dinner' }).expect(200);
    const list = (await call('get').expect(200)).body.data.conversations;
    expect(list[0].title).toBe('Dinner');
    expect(list[0]).not.toHaveProperty('turns');
    await call('patch', url).send({ pinned: true }).expect(200);
    expect((await call('get', '?search=rice')).body.data.conversations[0].pinned).toBe(true);
    expect((await call('get', '?search=.*')).body.data.conversations).toEqual([]);
    await call('patch', url + '/feedback', 'b').send({ index: 0, feedback: 'up' }).expect(404);
    await call('patch', url + '/feedback').send({ index: 99, feedback: 'down' }).expect(404);
    await call('patch', url + '/feedback').send({ index: 0, feedback: 'up' }).expect(200);
    expect((await call('get', url)).body.data.conversation.turns[0].feedback).toBe('up');
    expect((await call('get', url)).body.data.conversation.turns).toHaveLength(2);
    await PantryItem.create(['Groundnuts', 'Garlic', 'Paneer'].map(name => ({ ...item, name })));
    const personalized = { ...next, version: version + 1, usePreferences: true };
    const result = await call('post').send(personalized).expect(200);
    const context = JSON.parse(generate.mock.lastCall[0].contents.at(-1).parts[0].text);
    expect(context.pantry.items.map(i => i.name)).toEqual(['Fresh carrots']);
    expect(context.preferences.profile).toMatchObject({ dietaryPreference: 'vegan', allergies: ['peanuts'],
      preferredCuisines: ['Punjabi'], excludedIngredients: ['garlic'], preferHighProtein: true });
    expect(context.preferences.dailyTargets).toEqual({ proteinG: 75 });
    expect(JSON.stringify(context)).not.toContain(item.userId);
    expect(JSON.stringify(result.body)).not.toContain('peanuts');
    await UserPreference.updateOne({ userId: item.userId }, { preferredCuisines: ['Italian'] });
    await call('post').send({ message: 'Lunch?', usePreferences: true }).expect(200);
    const refreshed = JSON.parse(generate.mock.lastCall[0].contents.at(-1).parts[0].text);
    expect(refreshed.preferences.profile.preferredCuisines).toEqual(['Italian']);
    expect(refreshed.pantry).toBeUndefined();
    const recipe = { title: 'Carrot salad', minutes: 10, servings: 2,
      ingredients: [{ name: 'Carrot', quantity: 250, unit: 'g' }], steps: ['Grate the carrots.', 'Serve.'],
      perServing: { caloriesKcal: 40, carbsG: 9, proteinG: 1, fatG: 0 }, notes: 'Serve fresh.' };
    const prompt = { ...personalized, version: version + 2, generateRecipe: true, language: 'Hindi', replyTo: 0, regenerate: true };
    generate.mockResolvedValueOnce({ text: '{}' });
    await call('post').send(prompt).expect(502);
    generate.mockResolvedValueOnce({ text: JSON.stringify({ ...recipe, ingredients: [{ name: 'Peanuts', quantity: 1, unit: 'cup' }] }) });
    await call('post').send(prompt).expect(422);
    generate.mockResolvedValueOnce({ text: JSON.stringify(recipe) });
    const generated = await call('post').send(prompt).expect(200);
    recipe.ingredients[0].amount = '250 g';
    expect(generated.body.data.conversation.turns[3].recipe).toEqual(recipe);
    expect(generate.mock.lastCall[0].contents).toHaveLength(3);
    expect(generate.mock.lastCall[0].config.systemInstruction).toContain('Hindi');
    expect(generate.mock.lastCall[0].config.systemInstruction).toContain('distinct alternative');
    expect(generate.mock.lastCall[0].config.responseMimeType).toBe('application/json');
    const collection = (method, suffix = '', user = 'a') => request(app)[method]('/api/v1/chef/recipes' + suffix)
      .set('Authorization', 'Bearer ' + signAccessToken({ id: user.repeat(24), role: 'user' }).token);
    const source = { chatId: id, index: 3 };
    await collection('post', '', 'b').send(source).expect(404);
    await collection('post').send({ ...source, index: 0 }).expect(404);
    await collection('post').send({ ...source, recipe }).expect(400);
    await CookingSession.init();
    const cooking = (method, suffix = '', user = 'a') => request(app)[method]('/api/v1/cooking-sessions' + suffix)
      .set('Authorization', 'Bearer ' + signAccessToken({ id: user.repeat(24), role: 'user' }).token);
    await cooking('post', '', 'b').send(source).expect(404);
    await cooking('post').send({ ...source, steps: ['Injected'] }).expect(400);
    await UserPreference.updateOne({ userId: item.userId }, { excludedIngredients: ['Carrot'] });
    await cooking('post').send(source).expect(422);
    await UserPreference.updateOne({ userId: item.userId }, { excludedIngredients: [] });
    const batch = await PantryItem.create({ ...item, name: 'Carrot', quantity: 0.2, unit: 'kg' });
    const shopping = (suffix, method = 'post') => request(app)[method]('/api/v1/shopping-lists/' + suffix)
      .set('Authorization', 'Bearer ' + signAccessToken({ id: item.userId, role: 'user' }).token);
    const selection = { chefSource: source, measures: [{ quantity: 250, unit: 'g' }], indices: [0] };
    const preview = (await shopping('pantry-preview').send(selection).expect(200)).body.data;
    expect(preview.quantities).toEqual([50]);
    const shoppingResult = await shopping('from-recipe').send({ ...selection, name: 'Salad', pantryRevision: preview.pantryRevision }).expect(201);
    const groceries = shoppingResult.body.data.list;
    const purchase = groceries.items[0];
    expect(purchase.quantity).toBe(50);
    const checked = await shopping(groceries.id + '/items/' + purchase.id, 'patch').send({ purchased: true }).expect(200);
    const transfer = { itemIds: [purchase.id], revision: checked.body.data.list.revision, storageLocation: 'refrigerator' };
    await shopping(groceries.id + '/transfer').send(transfer).expect(200);
    await shopping(groceries.id + '/transfer').send(transfer).expect(200);
    expect((await shopping('pantry-preview').send(selection).expect(200)).body.data.quantities).toEqual([0]);
    await shopping('from-recipe').send({ ...selection, name: 'Stale', pantryRevision: preview.pantryRevision }).expect(409);
    await cooking('post').send({ ...source, measures: [{ quantity: 2, unit: 'handful' }] }).expect(400);
    const started = (await cooking('post').send(source).expect(201)).body.data.session;
    expect(started).toMatchObject({ source: 'ai', ingredients: recipe.ingredients, step: 1, steps: recipe.steps });
    await cooking('post').send(source).expect(409);
    const path = '/' + started.id;
    const act = (action, version, fields = {}) => cooking('patch', path).send({ action, version, ...fields }).expect(200);
    await act('timer-start', 0, { label: 'Rest', seconds: 60 });
    await act('next', 1);
    await act('pause', 2);
    const copy = await collection('post').send(source).expect(200);
    await collection('post').send(source).expect(200);
    await call('delete', url).expect(200);
    const restored = (await cooking('get', '/current')).body.data.session;
    expect(restored).toMatchObject({ step: 2, status: 'paused', timers: [{ label: 'Rest' }] });
    await act('resume', 3);
    expect((await act('complete', 4)).body.data.session.status).toBe('completed');
    const portion = { servings: 1, date: '2026-12-01', meal: 'lunch' };
    const entry = (await cooking('post', path + '/nutrition').send(portion).expect(200)).body.data.entry;
    expect(entry.aiEstimate).toBe(true);
    expect((await cooking('post', path + '/nutrition').send(portion)).body.data.entry.id).toBe(entry.id);
    const plan = (await cooking('get', path + '/consumption').expect(200)).body.data.consumption;
    expect(plan.rows[0].missing).toBe(0);
    expect(plan.rows[0].allocations).toHaveLength(2);
    expect((await PantryItem.findById(batch.id)).quantity).toBe(0.2);
    for (let i = 0; i < 2; i++) {
      await cooking('post', path + '/consumption').send({ revision: plan.revision, indices: [0] }).expect(200);
    }
    expect((await PantryItem.findById(batch.id)).quantity).toBe(0);
    expect(await PantryItem.countDocuments({ userId: item.userId, source: 'shopping', quantity: { $gt: 0 } })).toBe(0);
    expect((await cooking('get', '/chef-history')).body.data.items[0]._id).toBe(started.id);
    expect((await cooking('get', '/chef-history', 'b')).body.data.items).toEqual([]);
    const savedId = copy.body.data.id;
    await cooking('post', '', 'b').send({ savedRecipeId: savedId }).expect(404);
    const scaled = await cooking('post').send({ savedRecipeId: savedId, servings: 4,
      measures: [{ quantity: 500, unit: 'g' }] }).expect(201);
    expect(scaled.body.data.session.servings).toBe(4);
    expect(scaled.body.data.session.ingredients[0].quantity).toBe(500);
    await collection('patch', '/' + savedId, 'b').send({ favorite: true }).expect(404);
    await collection('patch', '/' + savedId).send({ favorite: true }).expect(200);
    expect((await collection('get')).body.data.items[0].favorite).toBe(true);
    await collection('patch', '/' + savedId).send({ favorite: false }).expect(200);
    expect((await collection('get')).body.data.items).toEqual([{ id: savedId, recipe }]);
    expect((await collection('get', '', 'b')).body.data.items).toEqual([]);
    await collection('delete', '/' + savedId, 'b').expect(404);
    await collection('delete', '/' + savedId).expect(200);
    expect((await collection('get')).body.data.items).toEqual([]);
    await call('get', url).expect(404);
  } finally {
    if (mongoose.connection.name === db && mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
}, 15000);
