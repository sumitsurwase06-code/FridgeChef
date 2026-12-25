import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { PantryItem } from '../src/models/PantryItem.js';
import { IngredientScan } from '../src/models/IngredientScan.js';
import { getDashboard } from '../src/services/pantry/dashboardService.js';
import { mergedQuantity } from '../src/services/pantry/importService.js';
import { createPantryItemSchema, updatePantryItemSchema } from '../src/validators/pantryValidator.js';
import { calculateExpiryStatus, calculateStockStatus, expiryWindow } from '../src/services/pantry/pantryService.js';

const app = createApp({ isTest: true });
const base = '/api/v1/pantry';
const milk = { name: 'Milk', quantity: 500, unit: 'ml', category: 'dairy' };

describe('Pantry rules', () => {
  it('converts compatible metric units and never combines unrelated batches', () => {
    const batch = { ...milk, normalizedName: 'Milk', quantity: 1, unit: 'l', storageLocation: 'pantry' };
    const row = { ...milk, storageLocation: 'pantry' };
    expect(mergedQuantity(batch, batch, row)).toBe(1.5);
    for (const change of [{ unit: 'cup' }, { storageLocation: 'freezer' }, { expiryDate: '2027-01-05' }]) {
      expect(() => mergedQuantity(batch, batch, { ...row, ...change })).toThrow();
    }
  });
  it.each([
    { name: ' ' }, { quantity: -1 }, { quantity: 0 }, { unit: 'box' },
    { storageLocation: 'garage' }, { category: 'invalid' }, { purchaseDate: '2026-02-30' },
    { userId: 'other' }, { source: 'scan' }, { scanId: null }, { normalizedName: 'override' },
    { lowStockThreshold: -1 },
  ])('rejects invalid creation fields %o', fields => {
    expect(createPantryItemSchema.safeParse({ ...milk, ...fields }).success).toBe(false);
  });

  it('allows zero on update but rejects empty changes', () => {
    expect(updatePantryItemSchema.safeParse({ quantity: 0 }).success).toBe(true);
    expect(updatePantryItemSchema.safeParse({}).success).toBe(false);
  });

  it('normalizes aliases and validates dates across partial changes', async () => {
    const item = new PantryItem({ ...milk, userId: new mongoose.Types.ObjectId(),
      name: 'Tamatar', purchaseDate: '2026-01-02' });
    await item.validate();
    expect(item.normalizedName).toBe('Tomato');
    item.expiryDate = '2026-01-01';
    await expect(item.validate()).rejects.toThrow(/precede/);
  });

  it('uses local midnight and an inclusive three-day expiry window', () => {
    const window = expiryWindow(new Date('2026-02-28T18:30:00Z'));
    expect(calculateExpiryStatus(null, window)).toBe('unknown');
    expect(calculateExpiryStatus(new Date('2026-02-28'), window)).toBe('expired');
    expect(calculateExpiryStatus(new Date('2026-03-01'), window)).toBe('expiring_soon');
    expect(calculateExpiryStatus(new Date('2026-03-04'), window)).toBe('expiring_soon');
    expect(calculateExpiryStatus(new Date('2026-03-05'), window)).toBe('fresh');
  });

  it.each([[0, 2, 'out_of_stock'], [2, 2, 'low_stock'], [3, 2, 'in_stock'], [1, null, 'in_stock']])(
    'classifies quantity %s with threshold %s', (quantity, lowStockThreshold, expected) => {
      expect(calculateStockStatus({ quantity, lowStockThreshold })).toBe(expected);
    });

  it.each(['', 'Bearer invalid'])('requires authentication (%s)', async header => {
    await request(app).get(base).set('Authorization', header).expect(401);
  });
});

describe.runIf(process.env.PANTRY_MONGO_TEST === '1')('Local MongoDB pantry API', () => {
  const dbName = 'fridgechef_test_' + new mongoose.Types.ObjectId();
  let owner, other;

  async function register(email) {
    const password = 'Test-user-4589!';
    const { body } = await request(app).post('/api/v1/auth/register')
      .send({ fullName: 'Pantry Tester', email, password, confirmPassword: password }).expect(201);
    return 'Bearer ' + body.data.accessToken;
  }

  beforeAll(async () => {
    await mongoose.connect('mongodb://127.0.0.1:27017/' + dbName, { serverSelectionTimeoutMS: 3000 });
    owner = await register('owner@example.com');
    other = await register('other@example.com');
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

  const call = (method, path = '', auth = owner) =>
    request(app)[method](base + path).set('Authorization', auth);

  it('builds an isolated dashboard across inventory pages and excludes archived batches', async () => {
    await request(app).get(base + '/dashboard').expect(401);
    const auth = await register('dashboard@example.com');
    const dashboard = async () => (await call('get', '/dashboard', auth).expect(200)).body.data;
    const empty = await dashboard();
    expect(empty.summary.totalItems).toBe(0);
    expect(empty.waste.days).toHaveLength(7);
    expect(empty.scans).toEqual([]);
    const { today } = expiryWindow();
    const { item } = (await call('post', '', auth).send({
      ...milk, expiryDate: today.toISOString().slice(0, 10), lowStockThreshold: 600,
    }).expect(201)).body.data;
    const userId = item.userId;
    await PantryItem.insertMany(Array.from({ length: 13 }, (_, i) => ({
      userId, name: 'Rice ' + i, category: 'grain', quantity: i, unit: 'kg', storageLocation: 'countertop',
    })));
    await IngredientScan.create([
      { userId, source: 'manual', status: 'confirmed' },
      { userId, source: 'camera', status: 'review' },
      { userId, source: 'upload', status: 'failed' },
    ]);
    const data = await dashboard();
    expect(data.summary).toMatchObject({ totalItems: 14, expiringSoon: 1, lowStock: 1, outOfStock: 1 });
    expect(data.recent).toHaveLength(5);
    expect(data.alerts).toMatchObject([{ name: 'Milk', daysToExpiry: 0 }]);
    expect(data.categories[0]).toEqual({ value: 'grain', count: 13 });
    expect(data.locations[0]).toEqual({ value: 'countertop', count: 13 });
    expect(data.scans.map(scan => scan.source).sort()).toEqual(['camera', 'upload']);
    await call('post', '/' + item.id + '/stock', auth).send({
      action: 'waste', quantity: 50, version: 0, reason: 'spoiled',
    }).expect(200);
    await call('delete', '/' + item.id, auth).expect(204);
    const after = await dashboard();
    expect(after.summary.totalItems).toBe(13);
    expect(after.alerts).toEqual([]);
    expect(after.waste.days.at(-1).count).toBe(1);
    expect(after.waste.totals).toEqual([{ unit: 'ml', quantity: 50 }]);
    const outsider = (await call('get', '/dashboard', other)).body.data;
    expect(outsider.scans).toEqual([]);
    expect(outsider.waste.totals).toEqual([]);
  });

  it('includes seven Indian calendar days of waste and keeps units separate', async () => {
    const userId = new mongoose.Types.ObjectId();
    const waste = ['2026-01-31T18:29:59Z', '2026-01-31T18:30:00Z', '2026-02-07T18:29:59Z', '2026-02-07T18:30:00Z']
      .map((recordedAt, index) => ({ recordedAt, name: 'Milk', unit: index === 1 ? 'l' : 'ml', quantity: 1, reason: 'expired' }));
    await PantryItem.create({ ...milk, userId, waste });
    const result = await getDashboard(userId, new Date('2026-02-07T18:29:59Z'));
    expect(result.waste.days.map(day => day.count)).toEqual([1, 0, 0, 0, 0, 0, 1]);
    expect(result.waste.totals).toEqual([{ unit: 'l', quantity: 1 }, { unit: 'ml', quantity: 1 }]);
  });

  it('rejects bad IDs, filters and protected fields', async () => {
    await call('get', '/bad').expect(400);
    await call('get', '?limit=101').expect(400);
    await call('post').send({ ...milk, source: 'scan' }).expect(422);
  });

  it('persists a batch, protects ownership and checks edits against stored dates', async () => {
    const result = await call('post').send({ ...milk, purchaseDate: '2026-02-01' }).expect(201);
    const path = '/' + result.body.data.item.id;
    expect((await call('get', path).expect(200)).body.data.item.name).toBe('Milk');
    await call('get', path, other).expect(404);
    await call('patch', path, other).send({ quantity: 1 }).expect(404);
    await call('delete', path, other).expect(404);
    await call('patch', path).send({ expiryDate: '2026-01-01' }).expect(422);
    const changed = await call('patch', path).send({ name: 'Tamatar', quantity: 0 }).expect(200);
    expect(changed.body.data.item).toMatchObject({ normalizedName: 'Tomato', stockStatus: 'out_of_stock' });
    await call('delete', path).expect(204);
    await call('get', path).expect(404);
  });

  it('filters batches, paginates and isolates totals and expiry lists', async () => {
    const { today, through } = expiryWindow();
    const day = d => d.toISOString().slice(0, 10);
    for (const fields of [
      { expiryDate: day(through), lowStockThreshold: 500 },
      { expiryDate: day(today) },
      { expiryDate: '2001-01-01' },
      { name: 'Rice', category: 'grain', storageLocation: 'countertop' },
    ]) await call('post').send({ ...milk, ...fields }).expect(201);
    const page = await call('get', '?search=mil&category=dairy&limit=2&page=2').expect(200);
    expect(page.body.data.pagination).toMatchObject({ total: 3, totalPages: 2 });
    expect(page.body.data.items).toHaveLength(1);
    expect(page.body.data).not.toHaveProperty('summary');
    const combined = await call('get', '?includeSummary=true&category=dairy&limit=2').expect(200);
    expect(combined.body.data.summary).toEqual((await call('get', '/summary')).body.data);
    expect(combined.body.data.items).toHaveLength(2);
    const all = (await call('get', '?includeSummary=true').expect(200)).body.data;
    expect(all.pagination.total).toBe(all.summary.totalItems);
    expect((await call('get', '?includeSummary=true', other)).body.data.summary.totalItems).toBe(0);
    await call('get', '?includeSummary=invalid').expect(400);
    expect((await call('get', '?storageLocation=countertop')).body.data.items).toHaveLength(1);
    expect((await call('get', '?search=.*')).body.data.items).toHaveLength(0);
    const expiring = await call('get', '/expiring').expect(200);
    expect(expiring.body.data.items.map(i => i.expiryDate)).toEqual([day(today), day(through)]);
    const path = '/' + expiring.body.data.items[0].id;
    await call('patch', path).send({ quantity: 0 }).expect(200);
    expect((await call('get', '/summary')).body.data).toEqual({
      totalItems: 4, expiringSoon: 2, expired: 1, lowStock: 1, outOfStock: 1,
    });
    expect((await call('get', '/summary', other)).body.data.totalItems).toBe(0);
    for (const suffix of ['', '/expiring']) {
      expect((await call('get', suffix, other)).body.data.items).toEqual([]);
    }
  });

  const manual = async ingredients => {
    const res = await request(app).post('/api/v1/scans/manual').set('Authorization', other)
      .send({ ingredients }).expect(201);
    return res.body.data.scan;
  };

  it('protects quantity updates and keeps waste separate from consumption and deletion', async () => {
    const { item } = (await call('post').send({ ...milk, quantity: 1, unit: 'l' })).body.data;
    const path = '/' + item.id;
    const stock = (action, quantity, version, extra = {}, auth = owner) =>
      call('post', path + '/stock', auth).send({ action, quantity, version, ...extra });
    await stock('increase', 1, 0, {}, other).expect(404);
    await stock('decrease', 2, 0).expect(422);
    await stock('waste', 1, 0).expect(422);
    await stock('consume', -1, 0).expect(422);
    await stock('increase', 0.2, 0).expect(200);
    await stock('decrease', 0.2, 1).expect(200);
    const attempts = await Promise.all([1, 2].map(() => stock('waste', 0.3, 2, { reason: 'spoiled' })));
    expect(attempts.map(r => r.status).sort()).toEqual([200, 409]);
    await call('patch', path).send({ version: 2, quantity: 999 }).expect(409);
    const response = await stock('consume', 0.7, 3).expect(200);
    expect(response.body.data.item).toMatchObject({ quantity: 0, stockStatus: 'out_of_stock' });
    await call('delete', path).expect(204);
    await call('get', path).expect(404);
    await stock('increase', 1, 4).expect(404);
    const history = (await call('get', '/waste').expect(200)).body.data;
    expect(history.entries).toMatchObject([{ name: 'Milk', reason: 'spoiled', quantity: 0.3, unit: 'l' }]);
    expect(history.totals).toEqual([{ _id: 'l', quantity: 0.3, count: 1 }]);
    expect((await call('get', '/waste', other)).body.data.entries).toEqual([]);
  });

  it('combines stock and expiry filters, sorts before paging and moves batches', async () => {
    const { today } = expiryWindow();
    const create = async fields => (await call('post').send({
      ...milk, name: 'Test spice', category: 'spice', ...fields,
    }).expect(201)).body.data.item;
    const undated = await create({ quantity: 3 });
    const expired = await create({ quantity: 1, lowStockThreshold: 1, expiryDate: '2001-01-01' });
    const soon = await create({ quantity: 2, expiryDate: today.toISOString().slice(0, 10) });
    expect(soon.daysToExpiry).toBe(0);
    await call('patch', '/' + soon.id).send({ storageLocation: 'freezer', version: 0 }).expect(200);
    const ids = async params => (await call('get', '?category=spice&' + params).expect(200))
      .body.data.items.map(batch => batch.id);
    expect(await ids('sort=expiry')).toEqual([expired.id, soon.id, undated.id]);
    expect(await ids('stock=low_stock&expiry=expired')).toEqual([expired.id]);
    expect(await ids('stock=in_stock&expiry=unknown')).toEqual([undated.id]);
    expect(await ids('expiry=expiring_soon&storageLocation=freezer')).toEqual([soon.id]);
    expect(await ids('sort=quantity_desc&limit=1&page=2')).toEqual([soon.id]);
    expect(await ids('stock=out_of_stock')).toEqual([]);
    await call('get', '?sort=invalid').expect(400);
  });
  const submit = (scanId, items, auth = other) =>
    call('post', '/import-scan', auth).send({ scanId, items });
  const row = { index: 0, quantity: 1, unit: 'l', storageLocation: 'pantry' };

  it('previews owned batches, rejects tampering and imports selected rows only once', async () => {
    const { id: scanId } = await manual([milk, { name: 'Apple', category: 'fruit' }]);
    const { id } = (await call('post', '', other).send(milk).expect(201)).body.data.item;
    await call('get', '/import-scan/' + scanId, owner).expect(404);
    await submit(scanId, [row], owner).expect(404);
    const preview = await call('get', '/import-scan/' + scanId, other).expect(200);
    expect(preview.body.data.matches.map(m => m.id)).toContain(id);
    await submit(scanId, [{ ...row, name: 'Rice' }]).expect(422);
    await submit(scanId, [row, row]).expect(422);
    await submit(scanId, [{ ...row, index: 2 }]).expect(422);
    const foreign = (await call('post').send(milk)).body.data.item.id;
    await submit(scanId, [{ ...row, mergeInto: foreign }]).expect(409);
    await submit(scanId, [row, { ...row, index: 1, mergeInto: id }]).expect(409);
    const merged = await submit(scanId, [{ ...row, mergeInto: id }]).expect(200);
    expect(merged.body.data).toMatchObject({ merged: 1, importedIndexes: [0] });
    const fruit = { ...row, index: 1, unit: 'piece', expiryDate: '2029-01-01', storageLocation: 'refrigerator' };
    const rest = await submit(scanId, [row, fruit]).expect(200);
    expect(rest.body.data).toMatchObject({ created: 1, skipped: 1, importedIndexes: [0, 1] });
    expect((await call('get', '/' + id, other)).body.data.item.quantity).toBe(1500);
    const batch = await PantryItem.findOne({ scanId });
    expect(batch.toJSON()).toMatchObject({ name: 'Apple', source: 'scan', expiryDate: '2029-01-01', storageLocation: 'refrigerator' });
    await call('delete', '/' + batch.id, other).expect(204);
    expect((await submit(scanId, [row, fruit])).body.data.skipped).toBe(2);
    expect(await PantryItem.countDocuments({ scanId })).toBe(0);
  });

  it('only allows nonempty reviews to transition to confirmed and checks ownership', async () => {
    const { id } = await manual([milk]);
    const confirm = (auth, ingredients) => request(app).post('/api/v1/scans/' + id + '/confirm')
      .set('Authorization', auth).send({ ingredients });
    for (const status of ['failed', 'processing']) {
      await IngredientScan.updateOne({ _id: id }, { status });
      await confirm(other, [milk]).expect(409);
    }
    await IngredientScan.updateOne({ _id: id }, { status: 'review' });
    await confirm(owner, [milk]).expect(404);
    await confirm(other, []).expect(422);
    await confirm(other, [milk]).expect(200);
    const repeat = await confirm(other, [{ ...milk, name: 'Cream' }]).expect(200);
    expect(repeat.body.data.alreadyConfirmed).toBe(true);
    expect(repeat.body.data.scan.confirmedIngredients[0].name).toBe('Milk');
  });

  it('rejects unconfirmed scans and prevents concurrent double imports', async () => {
    const { id: scanId } = await manual([milk, { name: 'Egg', category: 'egg' }]);
    await IngredientScan.updateOne({ _id: scanId }, { status: 'review' });
    await submit(scanId, [row]).expect(409);
    await IngredientScan.updateOne({ _id: scanId }, { status: 'confirmed' });
    const rows = [row, { ...row, index: 1, unit: 'piece' }];
    const results = await Promise.all([submit(scanId, rows), submit(scanId, rows)]);
    expect(results.map(r => r.status)).toContain(200);
    expect(await PantryItem.countDocuments({ scanId })).toBe(2);
    await IngredientScan.updateOne({ _id: scanId }, { $set: { importedIndexes: [] } });
    expect((await submit(scanId, rows)).body.data.recovered).toBe(2);
    expect(await PantryItem.countDocuments({ scanId })).toBe(2);
  });
});
