import { signAccessToken } from '../src/services/auth/tokenService.js';
import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { AdminEvent } from '../src/models/AdminEvent.js';
import { PantryItem } from '../src/models/PantryItem.js';
import { User } from '../src/models/User.js';
import { createInitialAdmin } from '../src/services/auth/createAdmin.js';

const app = createApp({ isTest: true });
const api = '/api/v1';
const overview = api + '/admin/overview';
const access = api + '/admin/access';
const activity = api + '/admin/activity';
const password = randomBytes(20).toString('hex');
const input = { email: 'owner@example.com', fullName: 'Test Owner', password, confirmPassword: password };

it('requires authentication and rejects role fields during registration', async () => {
  await request(app).get(api + '/admin/system').expect(401);
  await request(app).get(api + '/admin/ai').expect(401);
  await request(app).get(overview).expect(401);
  await request(app).get(access).expect(401).expect('Cache-Control', /no-store/);
  await request(app).post(activity).send({ password }).expect(401);
  await request(app).post(api + '/auth/register').send({ ...input, role: 'admin' }).expect(422);
});

describe.runIf(process.env.RECIPE_MONGO_TEST === '1')('administrator access', () => {
  const db = 'fridgechef_admin_test_' + new mongoose.Types.ObjectId();
  beforeAll(async () => {
    await mongoose.connect('mongodb://127.0.0.1:27017/' + db, { serverSelectionTimeoutMS: 5000 });
  });
  afterAll(async () => {
    try {
      if (mongoose.connection.name === db && mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase();
    } finally { await mongoose.disconnect(); }
  });

  it('enforces current membership on every administrator and recipe editor route', async () => {
    const account = await User.create({ fullName: 'Access Fixture', email: 'matrix@example.org',
      role: 'admin', passwordHash: 'unused' });
    const bearer = 'Bearer ' + signAccessToken({ id: account.id, role: 'admin' }).token;
    const adminReads = ['access', 'overview', 'users', 'users/' + account.id, 'reviews', 'system', 'ai', 'nutrition', 'ingredients'];
    const adminWrites = ['activity', 'users/' + account.id, 'reviews/' + account.id, 'ingredients', 'nutrition'];
    const endpoints = [
      ...adminReads.map(path => ['get', '/admin/' + path]),
      ...adminWrites.map(path => ['post', '/admin/' + path]),
      ['get', '/recipes/editor-options'], ['post', '/recipes'],
      ['patch', '/recipes/' + account.id], ['delete', '/recipes/' + account.id],
    ];
    for (const path of [...adminReads, 'editor-options']) {
      const url = path === 'editor-options' ? '/recipes/' + path : '/admin/' + path;
      const response = await request(app).get(api + url).set('Authorization', bearer)
        .expect(200).expect('Cache-Control', /no-store/);
      if (path === 'access') expect(response.body.data.permissions).not.toContain('roles:manage');
      expect(response.text).not.toMatch(/passwordHash|sessionVersion|accessToken|refreshToken/);
    }
    await User.updateOne({ _id: account.id }, { role: 'user' });
    for (const [method, path] of endpoints) {
      await request(app)[method](api + path).expect(401);
      await request(app)[method](api + path).set('Authorization', bearer).expect(403);
    }
    await User.deleteOne({ _id: account.id });
  }, 20000);

  it('refuses promotion and permits one initial account across concurrent commands', async () => {
    const existing = { ...input, email: 'member@example.com' };
    const member = (await request(app).post(api + '/auth/register').send(existing).expect(201)).body.data;
    expect(await createInitialAdmin(existing)).toBe(false);
    const bearer = 'Bearer ' + member.accessToken;
    await request(app).patch(api + '/me').set('Authorization', bearer).send({ fullName: 'Test', role: 'admin' }).expect(422);
    await request(app).get(api + '/admin/system').set('Authorization', bearer).expect(403);
    await request(app).get(api + '/admin/ai').set('Authorization', bearer).expect(403);
    await request(app).get(overview).set('Authorization', bearer).expect(403);
    await request(app).get(access).set('Authorization', bearer).expect(403);
    await request(app).post(activity).set('Authorization', bearer).send({ password }).expect(403);
    const attempts = await Promise.all([createInitialAdmin(input), createInitialAdmin({ ...input, email: 'second@example.com' })]);
    expect(attempts.filter(Boolean)).toHaveLength(1);
    expect(await createInitialAdmin({ ...input, email: 'third@example.com' })).toBe(false);
    expect(await User.countDocuments({ role: 'admin' })).toBe(1);
  }, 15000);

  it('returns aggregate dashboard data with zero-filled UTC days and no account details', async () => {
    await User.deleteMany({});
    expect(await createInitialAdmin(input)).toBe(true);
    const login = await request(app).post(api + '/auth/login').send({ email: input.email, password }).expect(200);
    await User.create({ fullName: 'Disabled Tester', email: 'disabled@example.com', passwordHash: 'unused',
      status: 'disabled', createdAt: new Date(Date.now() - 40 * 86400000) });
    const health = await request(app).get(api + '/admin/system').set('Authorization', 'Bearer ' + login.body.data.accessToken)
      .expect(200).expect('Cache-Control', /no-store/);
    expect(health.body.data.database).toMatchObject({ state: 'connected', latencyMs: expect.any(Number) });
    expect(health.body.data.resources.rss).toBeGreaterThan(0);
    expect(health.body.data.traffic.length).toBeGreaterThan(0);
    expect(health.text).not.toMatch(/mongodb:|email|password|accessToken|localhost|127\.0\.0\.1/i);
    const monitor = await request(app).get(api + '/admin/ai').set('Authorization', 'Bearer ' + login.body.data.accessToken)
      .expect(200).expect('Cache-Control', /no-store/);
    expect(monitor.body.data.features.map(item => item.feature)).toEqual(['chef', 'scan', 'planner']);
    expect(monitor.text).not.toMatch(/apiKey|email|prompt|accessToken/i);
    const response = await request(app).get(overview).set('Authorization', 'Bearer ' + login.body.data.accessToken)
      .expect(200).expect('Cache-Control', /no-store/);
    const data = response.body.data;
    expect(data.accounts).toEqual({ total: 2, active: 1, disabled: 1 });
    expect(data.recentLogins).toBe(1);
    expect(data.registrations).toHaveLength(30);
    expect(data.registrations.reduce((sum, row) => sum + row.count, 0)).toBe(1);
    expect(data.registrations.at(-1).date).toBe(data.generatedAt.slice(0, 10));
    expect(data.health.database).toBe(true);
    expect(data.cooking.total).toBe(0);
    expect(data.runtime.api.requests).toBeGreaterThan(0);
    expect(response.text).not.toContain(input.email);
    expect(response.text).not.toContain('passwordHash');
    expect(response.text).not.toContain('disabled@example.com');
    expect(await AdminEvent.exists({ action: 'overview', outcome: 'allowed' })).toBeTruthy();
  });

  it('manages accounts, invalidates sessions and deletes only confirmed requests', async () => {
    await User.deleteMany({});
    await createInitialAdmin(input);
    const login = async email => (await request(app).post(api + '/auth/login').send({ email, password }).expect(200)).body.data;
    const owner = await login(input.email);
    const email = 'member@example.com';
    const registered = await request(app).post(api + '/auth/register').send({ ...input, email }).expect(201);
    const member = registered.body.data;
    const base = api + '/admin/users';
    const call = (method, path, actor = owner) => request(app)[method](path).set('Authorization', 'Bearer ' + actor.accessToken);
    const path = base + '/' + member.user.id;
    const detail = async () => (await call('get', path).expect(200)).body.data.account;
    const change = async (action, status = 200, extra = {}) => {
      const target = await detail();
      await call('post', path).send({ action, updatedAt: target.updatedAt, password, ...extra }).expect(status);
    };
    await call('get', base, member).expect(403);
    const result = await call('get', base + '?role=user&search=member%40&status=active').expect(200);
    expect(result.body.data.total).toBe(1);
    expect(result.text).not.toContain('passwordHash');
    expect((await detail()).sessions).toBe(1);
    await change('suspend', 403, { password: 'incorrect' });
    await change('revoke');
    await call('get', api + '/me', member).expect(401);
    await request(app).post(api + '/auth/refresh').set('X-Requested-With', 'XMLHttpRequest')
      .set('Cookie', registered.headers['set-cookie'][0].split(';')[0]).expect(401);
    await change('suspend');
    await request(app).post(api + '/auth/login').send({ email, password }).expect(403);
    await change('reactivate');
    const before = await login(email);
    await change('promote');
    await call('get', access, before).expect(401);
    const promoted = await login(email);
    await call('get', access, promoted).expect(200);
    await call('post', base + '/' + owner.user.id, promoted)
      .send({ action: 'demote', updatedAt: owner.user.updatedAt, password }).expect(403);
    await change('demote');
    await call('get', access, promoted).expect(401);
    const active = await login(email);
    const deletion = value => call('post', api + '/me/deletion', active).send({ request: value, password }).expect(200);
    await deletion(true);
    await deletion(false);
    await change('delete', 409, { confirmEmail: email });
    await deletion(true);
    await change('decline');
    await deletion(true);
    expect((await call('get', base + '?pending=true')).body.data.total).toBe(1);
    await PantryItem.create({ userId: member.user.id, name: 'Carrot', quantity: 2, unit: 'piece' });
    await change('delete', 400, { confirmEmail: 'wrong@example.com' });
    await change('delete', 200, { confirmEmail: email });
    expect(await PantryItem.countDocuments({ userId: member.user.id })).toBe(0);
    await call('get', path).expect(404);
    expect(await AdminEvent.exists({ action: 'delete', target: member.user.id, outcome: 'allowed' })).toBeTruthy();
  }, 30000);

  it('protects ingredient identities, substitutions and stale edits', async () => {
    const path = api + '/admin/ingredients';
    await request(app).get(path).expect(401);
    const login = await request(app).post(api + '/auth/login').send({ email: input.email, password }).expect(200);
    const call = method => request(app)[method](path).set('Authorization', 'Bearer ' + login.body.data.accessToken);
    const item = { revision: 0, create: true, name: 'Test Melon', category: 'fruit', unit: 'g', aliases: ['Sample Melon'], disabled: [] };
    await call('post').send({ ...item, aliases: ['TAMATAR'] }).expect(409);
    await call('post').send(item).expect(200);
    await call('post').send(item).expect(409);
    await call('post').send({ ...item, revision: 1, name: 'Sample Melon' }).expect(409);
    await call('post').send({ ...item, revision: 1, create: false, name: 'Milk', aliases: [], category: 'dairy',
      unit: 'ml', disabled: ['Coconut Milk'] }).expect(200);
    const { items, revision } = (await call('get').expect(200)).body.data;
    expect(revision).toBe(2);
    expect(items.find(row => row.name === 'Milk').disabled).toEqual(['Coconut Milk']);
    expect(items.find(row => row.name === item.name).aliases).toEqual(item.aliases);
  });

  it('validates and versions nutrition records and uses overrides for alias calculations', async () => {
    const path = api + '/admin/nutrition';
    await request(app).get(path).expect(401);
    const token = async email => 'Bearer ' + (await request(app).post(api + '/auth/login')
      .send({ email, password }).expect(200)).body.data.accessToken;
    const member = await request(app).post(api + '/auth/register').send({ ...input, email: 'nutrition@example.com' }).expect(201);
    await request(app).get(path).set('Authorization', 'Bearer ' + member.body.data.accessToken).expect(403);
    const bearer = await token(input.email);
    const save = body => request(app).post(path).set('Authorization', bearer).send(body);
    const row = { name: 'Test Melon', revision: null, weights: { piece: 200, cup: 120 },
      source: { food: 'Sample', match: 'product', url: 'https://example.com/sample' },
      per100g: { caloriesKcal: 40, proteinG: 1, carbsG: 9, fatG: 0, fiberG: null, sodiumMg: 2 } };
    await save({ ...row, weights: { piece: 0, cup: null } }).expect(400);
    await save({ ...row, source: { ...row.source, url: 'http://example.com' } }).expect(400);
    await save({ ...row, per100g: { ...row.per100g, fatG: 99 } }).expect(400);
    await save(row).expect(200);
    await save(row).expect(409);
    const update = { ...row, revision: 1, per100g: { ...row.per100g, caloriesKcal: 42 } };
    await save(update).expect(200);
    await save(update).expect(409);
    const result = await request(app).post(api + '/nutrition/calculate').set('Authorization', bearer)
      .send({ servings: 2, ingredients: ['piece', 'tbsp', 'g'].map(unit => ({ name: 'Sample Melon', quantity: 1, unit })) }).expect(200);
    expect(result.body.data.perServing).toMatchObject({ caloriesKcal: 43.785, fiberG: null });
    expect(await AdminEvent.exists({ action: 'nutrition-update' })).toBeTruthy();
  });

  it('checks current role and status, requires password confirmation, logs safe fields and throttles failures', async () => {
    await User.deleteMany({});
    await AdminEvent.deleteMany({});
    expect(await createInitialAdmin(input)).toBe(true);
    const admin = await User.findOne({ role: 'admin' });
    const login = await request(app).post(api + '/auth/login').send({ email: admin.email, password }).expect(200);
    const bearer = 'Bearer ' + login.body.data.accessToken;
    const open = () => request(app).get(access).set('Authorization', bearer);
    const confirm = value => request(app).post(activity).set('Authorization', bearer).send({ password: value });
    await open().expect(200);
    await confirm('wrong').expect(403);
    const result = await confirm(password).expect(200).expect('Cache-Control', /no-store/);
    expect(result.body.data.events).toEqual(expect.arrayContaining([
      expect.objectContaining({ action: 'setup' }), expect.objectContaining({ action: 'access', outcome: 'allowed' }),
      expect.objectContaining({ action: 'activity', outcome: 'denied' }),
    ]));
    expect(result.text).not.toContain(password);
    expect(result.text).not.toContain(admin.email);
    for (let i = 0; i < 4; i++) await confirm('wrong').expect(403);
    await confirm(password).expect(429);
    expect(await AdminEvent.exists({ action: 'activity', outcome: 'limited' })).toBeTruthy();
    await User.updateOne({ _id: admin.id }, { role: 'user' });
    await open().expect(403);
    await User.updateOne({ _id: admin.id }, { role: 'admin', status: 'disabled' });
    await open().expect(403);
    await User.deleteOne({ _id: admin.id });
    await open().expect(401);
  }, 15000);
});
