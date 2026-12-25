import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import { IngredientScan } from '../src/models/IngredientScan.js';
import { Recipe } from '../src/models/Recipe.js';
import { CookingSession } from '../src/models/CookingSession.js';
import { listUserScans } from '../src/services/scan/scanService.js';
import { listRecipeMatches } from '../src/services/recipe/matchingService.js';
import { Directory, directory, withDirectory } from '../src/services/ingredientDirectory.js';
import { catalog } from '../src/services/adminIngredients.js';

describe.runIf(process.env.RECIPE_MONGO_TEST === '1')('Backend performance regressions', () => {
  const db = 'fridgechef_perf_test_' + new mongoose.Types.ObjectId();
  const userId = new mongoose.Types.ObjectId();
  const other = new mongoose.Types.ObjectId();
  const createdAt = new Date('2026-01-01');
  const rows = Array.from({ length: 180 }, (_, i) => i);
  beforeAll(async () => {
    await mongoose.connect('mongodb://127.0.0.1:27017/' + db, { serverSelectionTimeoutMS: 5000 });
    await Promise.all([IngredientScan.init(), Recipe.init(), CookingSession.init()]);
    await IngredientScan.collection.insertMany(rows.map(i => ({
      userId: i < 150 ? userId : other, createdAt, status: 'confirmed', source: 'manual',
      confirmedIngredients: [{ name: 'Tomato' }], importedIndexes: [0],
    })));
    await CookingSession.collection.insertMany(rows.map(i => ({
      userId, status: 'completed', ai: { title: 'Fixture' }, endedAt: new Date(+createdAt + i),
    })));
    await Recipe.collection.insertMany(rows.map(i => ({
      slug: 'dish-' + i, title: 'Dish ' + i, servings: 1, totalMinutes: rows.length - i,
      status: 'published', ingredients: [{ name: 'Rice', unit: 'g', quantity: 20 }],
    })));
  }, 15000);
  afterAll(async () => {
    try {
      if (mongoose.connection.name === db && mongoose.connection.readyState === 1) {
        await mongoose.connection.dropDatabase();
      }
    } finally {
      await mongoose.disconnect();
    }
  });

  it('uses ordered indexes for the first page without a blocking sort', async () => {
    const newest = { createdAt: -1, _id: -1 };
    for (const [model, filter, sort] of [
      [IngredientScan, { userId }, newest],
      [IngredientScan, { userId, status: 'confirmed' }, newest],
      [Recipe, { status: 'published' }, { title: 1, _id: 1 }],
      [CookingSession, { userId, status: 'completed', ai: { $exists: true }, historyHidden: { $ne: true } },
        { endedAt: -1, _id: -1 }],
    ]) {
      const { executionStats } = await model.find(filter).sort(sort).limit(10).explain('executionStats');
      expect(executionStats.nReturned).toBe(10);
      expect(executionStats.totalDocsExamined).toBeLessThanOrEqual(10);
      expect(JSON.stringify(executionStats.executionStages)).not.toContain('"stage":"SORT"');
    }
  });

  it('paginates equal timestamps deterministically and omits detail arrays from summaries', async () => {
    const read = (page, view) => listUserScans({ userId: String(userId), status: 'confirmed', page, limit: 10, view });
    const full = await read(1, 'full');
    const first = await read(1, 'summary');
    const next = await read(2, 'summary');
    expect(first.pagination).toMatchObject({ total: 150, totalPages: 15 });
    expect(first.scans.map(row => row.id)).toEqual(full.scans.map(row => row.id));
    const ids = [...first.scans, ...next.scans].map(row => row.id);
    expect(new Set(ids).size).toBe(20);
    expect(ids).toEqual([...ids].sort().reverse());
    expect(first.scans[0]).toMatchObject({ confirmedCount: 1, importedCount: 1, detectedCount: 0 });
    expect(first.scans[0]).not.toHaveProperty('confirmedIngredients');
    expect(JSON.stringify(first).length).toBeLessThan(JSON.stringify(full).length);
  });

  it('keeps the globally best matches even when they arrive in the last cursor batch', async () => {
    const read = page => listRecipeMatches(userId, { page, limit: 9, minMatch: 0 });
    const second = await read(2);
    expect(second.pagination).toEqual({ page: 2, limit: 9, total: 180, totalPages: 20 });
    expect(second.matches.map(row => row.recipe.totalMinutes)).toEqual([10,11,12,13,14,15,16,17,18]);
    expect((await read(21)).matches).toEqual([]);
  });

  it('reuses reference data only while its revision matches, including an external edit', async () => {
    const entry = { name: 'Sample', aliases: ['original'], disabled: [] };
    await Directory.create({ _id: 'catalog', revision: 1, entries: [entry] });
    const first = await withDirectory(catalog);
    expect(await withDirectory(catalog)).toBe(first);
    await Directory.updateOne({ _id: 'catalog' }, { $inc: { revision: 1 }, $set: { 'entries.0.aliases': ['updated'] } });
    const next = await withDirectory(directory);
    expect(next.aliases.has('original')).toBe(false);
    expect(next.aliases.get('updated')).toBe('Sample');
    expect((await withDirectory(catalog)).revision).toBe(2);
  });
});
