import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { build } from 'vite';
import mongoose from 'mongoose';
import { IngredientScan } from '../src/models/IngredientScan.js';
import { PantryItem } from '../src/models/PantryItem.js';
import { ChefConversation } from '../src/models/ChefConversation.js';
import { RefreshSession } from '../src/models/RefreshSession.js';

// Replace only the external SDK call. Keep the adapter, schema and retry logic.
const generate = vi.hoisted(() => vi.fn());
vi.mock('@google/genai', async importOriginal => ({
  ...await importOriginal(),
  GoogleGenAI: class {
    models = { generateContent: generate };
  },
}));

const dbName = 'fridgechef_integration_' + new mongoose.Types.ObjectId();
const servers = [];
let browser, page, webOrigin, apiOrigin, member;

async function listen(handler) {
  const server = createServer(handler);
  servers.push(server);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return 'http://127.0.0.1:' + server.address().port;
}

beforeAll(async () => {
  let bundle;
  webOrigin = await listen((req, res) => {
    if (req.url === '/client.js') {
      res.setHeader('Content-Type', 'text/javascript');
      return res.end(bundle);
    }
    res.setHeader('Content-Type', 'text/html');
    res.end('<!doctype html><script src="/client.js"></script>');
  });
  const uri = 'mongodb://127.0.0.1:27017/' + dbName;
  for (const [key, value] of Object.entries({
    MONGODB_URI: uri, CORS_ORIGINS: webOrigin, JWT_ACCESS_SECRET: randomBytes(32).toString('hex'),
    GEMINI_API_KEY: 'integration-fixture', COOKIE_SECURE: 'false', COOKIE_SAME_SITE: 'lax',
    BCRYPT_WORK_FACTOR: '4',
  })) vi.stubEnv(key, value);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 4000 });
  const { createApp } = await import('../src/app.js');
  apiOrigin = await listen(createApp({ isTest: true, corsOrigins: [webOrigin] }));
  const result = await build({
    configFile: false, envDir: false, logLevel: 'error',
    define: {
      'process.env.NODE_ENV': JSON.stringify('production'),
      'import.meta.env.VITE_API_BASE_URL': JSON.stringify(apiOrigin + '/api/v1'),
    },
    build: { write: false, lib: { entry: resolve('integration/browserClient.js'), formats: ['iife'], name: 'TestClient' } },
  });
  const buildOutput = Array.isArray(result) ? result[0] : result;
  bundle = buildOutput.output.find(asset => asset.type === 'chunk').code;
  browser = await chromium.launch({ channel: 'chrome' });
});

afterAll(async () => {
  try {
    await browser?.close();
  } finally {
    for (const server of servers) {
      server.close();
      server.closeAllConnections();
    }
    try {
      if (mongoose.connection.readyState === 1 && mongoose.connection.name === dbName) {
        await mongoose.connection.dropDatabase();
      }
    } finally {
      await mongoose.disconnect();
      vi.unstubAllEnvs();
    }
  }
});

async function register() {
  const email = new mongoose.Types.ObjectId() + '@example.com';
  return page.evaluate(async email => {
    const password = 'Example-only-874!';
    return globalThis.fc.auth().register({ fullName: 'Integration Tester', email, password, confirmPassword: password });
  }, email);
}

beforeEach(async () => {
  generate.mockReset();
  page = await browser.newPage();
  page.on('pageerror', error => console.error(error.message));
  await page.goto(webOrigin);
  member = await register();
});

afterEach(async () => { await page?.context().close(); });

const milk = { name: 'Milk', category: 'dairy', quantity: 500, unit: 'ml' };

it('recovers after a network interruption and rejects stale pantry edits', async () => {
  const item = await page.evaluate(async fields => {
    const { pantry } = globalThis.fc;
    await pantry.saveItem(null, fields);
    return (await pantry.listItems({ includeSummary: true })).items[0];
  }, milk);
  const consume = () => page.evaluate(item => globalThis.fc.failure(() =>
    globalThis.fc.pantry.adjustStock(item, { action: 'consume', quantity: 100 })), item);
  await page.context().setOffline(true);
  expect(await consume()).toMatchObject({ isNetworkError: true, status: 0 });
  expect((await PantryItem.findById(item.id)).quantity).toBe(500);
  await page.context().setOffline(false);
  await page.evaluate(async item => {
    await globalThis.fc.pantry.adjustStock(item, { action: 'consume', quantity: 100 });
  }, item);
  expect(await consume()).toMatchObject({ status: 409, isNetworkError: false });
  const dashboard = await page.evaluate(() => globalThis.fc.pantry.getDashboard());
  expect(dashboard.recent).toMatchObject([{ id: item.id, quantity: 400 }]);
  expect((await PantryItem.findById(item.id)).quantity).toBe(400);
});

const recognition = { text: JSON.stringify({ ingredients: [{ ...milk, certainty: 'likely' }], warnings: [] }) };

it('restores a cookie session after reload, refreshes a rejected token and honors global logout', async () => {
  const cookies = await page.context().cookies();
  expect(cookies.some(cookie => cookie.httpOnly)).toBe(true);
  await page.reload();
  const restored = await page.evaluate(async () => {
    const { auth, pantry } = globalThis.fc;
    await auth().initializeAuth();
    const id = auth().user.id;
    await pantry.getDashboard();
    return id;
  });
  expect(restored).toBe(member.id);
  let rejected = false;
  await page.route(apiOrigin + '/api/v1/pantry/dashboard', route => {
    rejected = true;
    return route.continue({ headers: { ...route.request().headers(), authorization: 'Bearer expired' } });
  }, { times: 1 });
  const dashboard = await page.evaluate(() => globalThis.fc.pantry.getDashboard());
  expect(rejected).toBe(true);
  expect(dashboard.summary.totalItems).toBe(0);
  expect(await RefreshSession.countDocuments({ userId: member.id })).toBe(3);
  await page.evaluate(() => globalThis.fc.auth().logoutAll());
  await page.reload();
  expect(await page.evaluate(async () => {
    await globalThis.fc.auth().initializeAuth();
    return globalThis.fc.auth().isAuthenticated;
  })).toBe(false);
  expect(await RefreshSession.countDocuments({ userId: member.id, revokedAt: null })).toBe(0);
});

it('retries a transient scan failure once, confirms edits and imports a single persistent batch', async () => {
  generate.mockRejectedValueOnce({ status: 503 }).mockResolvedValueOnce(recognition);
  const scan = await page.evaluate(() => globalThis.fc.upload());
  expect(generate).toHaveBeenCalledTimes(2);
  expect(generate.mock.calls[0][0].contents[0].parts[1].inlineData.mimeType).toBe('image/png');
  expect(scan).toMatchObject({ status: 'review', detectedIngredients: [milk] });
  expect(await PantryItem.countDocuments({ userId: member.id })).toBe(0);
  const imported = await page.evaluate(async ({ id, item }) => {
    const { scans, pantry } = globalThis.fc;
    await scans.confirmScan(id, [item]);
    const rows = [{ index: 0, quantity: item.quantity, unit: item.unit, storageLocation: 'refrigerator' }];
    return [await pantry.importScan(id, rows), await pantry.importScan(id, rows)];
  }, { id: scan.id, item: { ...milk, quantity: 650 } });
  expect(imported).toMatchObject([{ created: 1 }, { skipped: 1 }]);
  expect(await PantryItem.find({ scanId: scan.id }).lean()).toMatchObject([{ quantity: 650 }]);
  await page.reload();
  const [dashboard, history] = await page.evaluate(async () => {
    const { auth, pantry, scans } = globalThis.fc;
    await auth().initializeAuth();
    return Promise.all([pantry.getDashboard(), scans.listScans()]);
  });
  expect(dashboard.recent).toMatchObject([{ name: 'Milk', quantity: 650 }]);
  expect(history.scans).toMatchObject([{ id: scan.id, status: 'confirmed', importedCount: 1 }]);
  await page.evaluate(() => globalThis.fc.auth().logout());
  await register();
  const [error, empty] = await page.evaluate(id => {
    const { failure, scans, pantry } = globalThis.fc;
    return Promise.all([failure(() => scans.getScanById(id)), pantry.getDashboard()]);
  }, scan.id);
  expect(error.status).toBe(404);
  expect(empty.summary.totalItems).toBe(0);
});

it.each([
  ['invalid JSON', 502, 'AI_RESPONSE_INVALID'],
  ['quota', 429, 'AI_PROVIDER_RATE_LIMITED'],
])('handles %s and recovers through manual entry', async (mode, status, code) => {
  if (status === 429) generate.mockRejectedValueOnce({ status, message: 'private provider detail' });
  else generate.mockResolvedValueOnce({ text: 'invalid JSON' });
  const error = await page.evaluate(() => globalThis.fc.failure(globalThis.fc.upload));
  expect(error).toMatchObject({ status, code, requestId: expect.any(String) });
  expect(error.message).not.toContain('private provider detail');
  expect(await IngredientScan.findOne({ userId: member.id }).lean()).toMatchObject({ status: 'failed', errorCode: code });
  const manual = await page.evaluate(item => globalThis.fc.scans.createManualScan([item]), milk);
  expect(manual).toMatchObject({ status: 'confirmed', source: 'manual' });
  expect(generate).toHaveBeenCalledOnce();
  expect(await PantryItem.countDocuments({ userId: member.id })).toBe(0);
});

it('shares pantry context on request and persists only complete AI Chef turns', async () => {
  generate.mockResolvedValueOnce({ text: 'Make a milk pudding.' })
    .mockRejectedValueOnce({ status: 503 }).mockResolvedValueOnce({ text: 'Serve chilled.' });
  const chat = await page.evaluate(async item => {
    const { pantry, chef } = globalThis.fc;
    await pantry.saveItem(null, item);
    return chef.sendQuestion('What can I make?', null, undefined, true);
  }, milk);
  const context = JSON.parse(generate.mock.calls[0][0].contents[0].parts[0].text);
  expect(context.pantry.items).toMatchObject([{ name: 'Milk', quantity: 500 }]);
  const error = await page.evaluate(chat => globalThis.fc.failure(() =>
    globalThis.fc.chef.sendQuestion('How do I serve it?', chat)), chat);
  expect(error.status).toBe(503);
  expect((await ChefConversation.findById(chat.id)).turns).toHaveLength(1);
  const updated = await page.evaluate(chat => globalThis.fc.chef.sendQuestion('How do I serve it?', chat), chat);
  expect(updated.turns).toMatchObject([{ reply: 'Make a milk pudding.' }, { reply: 'Serve chilled.' }]);
  const turns = generate.mock.calls[2][0].contents;
  expect(turns.map(turn => turn.role)).toEqual(['user', 'model', 'user']);
  expect(JSON.stringify(turns)).not.toContain('"pantry"');
  await page.reload();
  const reopened = await page.evaluate(async id => {
    await globalThis.fc.auth().initializeAuth();
    return globalThis.fc.chef.openChat(id);
  }, chat.id);
  expect(reopened.turns).toEqual(updated.turns);
});
