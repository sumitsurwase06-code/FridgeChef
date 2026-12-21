import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { build } from 'vite';

// Build into memory, leaving both the developer's dist and .env files untouched.
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
process.env.VITE_API_BASE_URL = '/api/v1';
const bundle = await build({ build: { write: false }, envDir: false, logLevel: 'error' });
const files = new Map(bundle.output.map(file => ['/' + file.fileName, file.code ?? file.source]));
const mongoose = createRequire(new URL('../../backend/package.json', import.meta.url))('mongoose');
const dbName = 'fridgechef_e2e_' + new mongoose.Types.ObjectId();
const uri = 'mongodb://127.0.0.1:27017/' + dbName;
let api;
let browser;
const server = createServer((req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  if (path.startsWith('/api/')) return api(req, res);
  const file = files.has(path) ? path : '/index.html';
  res.setHeader('Content-Type', file.endsWith('.js') ? 'text/javascript' :
    file.endsWith('.css') ? 'text/css' : file.endsWith('.jpg') ? 'image/jpeg' : 'text/html; charset=utf-8');
  res.end(files.get(file));
});

try {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = 'http://127.0.0.1:' + server.address().port;
  Object.assign(process.env, {
    NODE_ENV: 'test', MONGODB_URI: uri, CORS_ORIGINS: origin, GEMINI_API_KEY: '',
    JWT_ACCESS_SECRET: randomBytes(32).toString('hex'), COOKIE_SECURE: 'false',
  });
  const { createApp } = await import('../../backend/src/app.js');
  const { IngredientScan } = await import('../../backend/src/models/IngredientScan.js');
  const { User } = await import('../../backend/src/models/User.js');
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  api = createApp({ isTest: true, corsOrigins: [origin] });
  browser = await chromium.launch({
    channel: 'chrome',
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
  });
  const page = await browser.newPage({ baseURL: origin, viewport: { width: 1360, height: 950 } });
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => route.request().url().startsWith(origin + '/') ?
    route.continue() : route.abort());
  const click = name => page.getByRole('button', { name, exact: true }).click();
  const see = text => page.getByText(text, { exact: true }).first().waitFor();
  const fits = async () => assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    'Inventory extends beyond the viewport');

  const email = 'pantry@example.com';
  const password = 'Temporary-' + randomBytes(10).toString('hex');
  await page.goto('/app/pantry');
  await page.waitForURL('**/login');
  await page.goto('/register');
  for (const [field, value] of Object.entries({
    name: 'Kitchen Tester', email, password, 'confirm-password': password,
  })) await page.fill('#register-' + field, value);
  await click('Create Account');
  for (let step = 1; step <= 4; step++) {
    await see('Step ' + step + ' of 5');
    await click('Continue');
  }
  await click('Complete Setup');
  await see('Add an ingredient to start tracking your pantry.');
  await click('Add ingredient');
  await page.fill('#pantry-name', 'Milk');
  await page.selectOption('#pantry-unit', 'l');
  await page.selectOption('#pantry-category', 'dairy');
  await page.fill('#pantry-lowStockThreshold', '2');
  await page.locator('dialog button[type=submit]').click();
  await see('Milk');
  console.log('PASS registration, onboarding and dashboard quick-add');

  // Start at the AI review boundary. No images or credentials leave the test server.
  const user = await User.findOne({ email });
  const scan = await IngredientScan.create({
    userId: user._id, status: 'review', source: 'camera',
    detectedIngredients: [
      { itemId: 'a', name: 'Milk', normalizedName: 'Milk', category: 'dairy', quantity: 400, unit: 'ml' },
      { itemId: 'b', name: 'Egg', normalizedName: 'Egg', category: 'egg' },
    ],
  });
  await page.goto('/app/scans/' + scan.id);
  await page.fill('#ing-qty-0', '500');
  await click('Confirm Ingredients');
  await click('Add to Pantry');
  await page.selectOption('#import-0-merge', { index: 1 });
  await page.getByRole('checkbox', { name: 'Egg' }).uncheck();
  await click('Import selected (1)');
  await see('1 of 2 added to pantry');
  await page.reload();
  await see('1 of 2 added to pantry');
  await page.setViewportSize({ width: 375, height: 740 });
  await click('Add to Pantry');
  await page.fill('#import-1-quantity', '4');
  await page.selectOption('#import-1-unit', 'piece');
  await page.selectOption('#import-1-storage', 'refrigerator');
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' }).format(new Date());
  await page.fill('#import-1-expiry', today);
  await fits();
  await click('Import selected (1)');
  await see('2 of 2 added to pantry');
  await page.reload();
  await see('2 of 2 added to pantry');
  assert.equal(await page.getByText('Add to Pantry').count(), 0);
  await page.getByText('View My Pantry').click();
  await see('1.5 l');
  await see('Expires today');
  await fits();
  console.log('PASS review, unit conversion, partial import, reload and duplicate prevention');

  await page.selectOption('#filter-stock', 'low_stock');
  await see('1 batch found');
  await click('Move');
  await page.selectOption('#pantry-storageLocation', 'freezer');
  await click('Move batch');
  await page.locator('article').getByText(/Freezer/).waitFor();
  await click('Log waste');
  await page.fill('#pantry-quantity', '0.5');
  await page.selectOption('#waste-reason', 'spoiled');
  await click('Record waste');
  await see('1 l');
  await click('Consume');
  await click('Mark as consumed');
  await see('No matching ingredients');
  await page.selectOption('#filter-stock', 'out_of_stock');
  await see('0 l');
  await click('Delete Milk');
  await click('Delete');
  await see('No matching ingredients');
  await page.goto('/app');
  await see('0.5 l');
  await see('Expires today');
  await page.locator('.recharts-bar-rectangle').first().waitFor({ state: 'attached' });
  await fits();
  await page.getByText('Waste history', { exact: true }).click();
  await see('Spoiled');
  console.log('PASS mobile inventory, waste, consumption, deletion and dashboard consistency');

  await page.setViewportSize({ width: 1360, height: 950 });
  await click('Sign Out');
  await page.waitForURL(origin + '/');
  await page.goto('/app/pantry?storageLocation=refrigerator');
  await page.waitForURL('**/login');
  await page.fill('#login-email', email);
  await page.fill('#login-password', password);
  await click('Sign In');
  await see('Expires today');
  assert.equal(await page.inputValue('#filter-storage'), 'refrigerator');
  await click('Dashboard');
  await page.getByRole('link', { name: /Expiring soon/ }).click();
  await see('4 pieces');
  assert.equal(await page.inputValue('#filter-expiry'), 'expiring_soon');
  console.log('PASS logout, protected route, login and persisted filtered inventory');

  await page.goto('/app/scan');
  await page.getByRole('tab', { name: 'Use Camera' }).click();
  await page.waitForFunction(() => document.querySelector('video')?.videoWidth > 0);
  await click('Capture Photograph');
  await click('Use Photograph');
  await page.getByRole('checkbox').check();
  const [failure] = await Promise.all([
    page.waitForResponse(r => r.url() === origin + '/api/v1/scans' && r.request().method() === 'POST'),
    page.getByRole('main').getByRole('button', { name: 'Scan Ingredients', exact: true }).click(),
  ]);
  assert.equal((await failure.json()).error.code, 'AI_SERVICE_NOT_CONFIGURED');
  await click('Enter Manually');
  await page.fill('#ing-name-0', 'Carrot');
  await page.fill('#ing-qty-0', '3');
  await page.selectOption('#ing-unit-0', 'piece');
  await click('Confirm Ingredients');
  await click('Add to Pantry');
  await click('Import selected (1)');
  await see('1 of 1 added to pantry');
  await page.getByText('View My Pantry').click();
  await see('3 pieces');
  const { seedCatalog } = await import('../../backend/src/services/recipe/seedCatalog.js');
  const { buildCatalog } = await import('../../backend/src/data/recipes/catalog.js');
  const catalog = buildCatalog();
  assert.equal((await seedCatalog()).inserted, catalog.length);
  const photos = catalog.map(({ slug }) => {
    const path = [...files.keys()].find(name => name.startsWith('/assets/' + slug + '-') && name.endsWith('.jpg'));
    assert(path, 'Missing image for ' + slug);
    return path;
  });
  assert.equal(new Set(photos).size, catalog.length);
  await page.evaluate(async paths => {
    for (const path of paths) {
      const image = new Image();
      image.src = path;
      await image.decode();
      if (!image.naturalWidth || !image.naturalHeight) throw new Error('Invalid photo ' + path);
    }
  }, photos);
  console.log('PASS decoding all ' + photos.length + ' catalog images');
  await page.setViewportSize({ width: 1360, height: 950 });
  await page.getByText('Explore Recipes', { exact: true }).first().click();
  await page.waitForURL('**/app/recipes');
  await page.locator('article').first().waitFor();
  await click('All recipes');
  await click('Next');
  await click('Previous');
  await page.setViewportSize({ width: 375, height: 812 });
  await page.getByLabel('Recipe or ingredient').fill('Paneer Bhurji');
  await page.getByLabel('Servings', { exact: true }).fill('4');
  await click('Search');
  const photo = page.getByAltText('Illustration of Paneer Bhurji');
  await photo.evaluate(img => img.decode());
  await click('Open Paneer Bhurji');
  await see('Ingredients for 4 servings');
  await page.getByRole('dialog').locator('img').evaluate(img => img.decode());
  await page.getByRole('dialog').getByRole('button', { name: 'Save Paneer Bhurji' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Remove Paneer Bhurji from saved recipes' }).waitFor();
  await see('Method');
  const modal = page.getByRole('dialog');
  await modal.getByRole('checkbox').first().check();
  await modal.getByText(/1 of .* gathered/).waitFor();
  await click('Increase servings');
  await see('Ingredients for 5 servings');
  await modal.getByText(/0 of .* gathered/).waitFor();
  assert(await modal.evaluate(node => node.scrollWidth <= node.clientWidth));
  await see('2½ pieces');
  if (process.env.RECIPE_PREVIEWS) await page.screenshot({ path: 'recipe-mobile.png' });
  await page.setViewportSize({ width: 1100, height: 800 });
  if (process.env.RECIPE_PREVIEWS) await page.screenshot({ path: 'recipe-desktop.png' });
  await modal.getByText('Still needed').click();
  await see('Still needed for 5 servings');
  await click('Start cooking');
  await click('Next step');
  await click('Previous step');
  await page.setViewportSize({ width: 375, height: 812 });
  await fits();
  await click('Reviews');
  await click('4 stars');
  await page.getByLabel('Your review').fill('Easy to prepare.');
  await click('Ingredients');
  await click('Reviews');
  assert.equal(await page.getByLabel('Your review').inputValue(), 'Easy to prepare.');
  await click('Post rating');
  await see('Rating saved.');
  await see('Easy to prepare.');
  await click('5 stars');
  await click('Update rating');
  await see('★ 5 / 5 · 1 rating');
  await click('Method');
  for (let i = 0; i < 50 && await modal.getByText('Next step').count(); i++) await click('Next step');
  await click('Finish');
  await modal.waitFor({ state: 'hidden' });
  await page.setViewportSize({ width: 1360, height: 950 });
  await click('Sign Out');
  await page.waitForURL(origin + '/');
  await page.goto('/app/saved');
  await page.waitForURL('**/login');
  await page.fill('#login-email', email);
  await page.fill('#login-password', password);
  await click('Sign In');
  await see('Paneer Bhurji');
  await page.setViewportSize({ width: 375, height: 812 });
  await click('Remove Paneer Bhurji from saved recipes');
  await see('No saved recipes yet');
  await click('Undo');
  await see('Paneer Bhurji');
  await page.reload();
  await see('Paneer Bhurji');
  await photo.evaluate(img => img.decode());
  await fits();
  console.log('PASS saved recipe across sign-in, mobile removal, undo and reload');
  await page.goto('/app/recipes');
  await click('Recently viewed');
  await page.locator('time').filter({ hasText: 'Viewed' }).waitFor();
  await click('Cooked');
  await page.locator('time').filter({ hasText: 'Cooked' }).waitFor();
  await click('Open Paneer Bhurji');
  await click('Reviews');
  await see('Easy to prepare.');
  page.once('dialog', dialog => dialog.accept());
  await click('Delete review');
  await see('Review deleted.');
  await click('Close recipe');
  page.once('dialog', dialog => dialog.accept());
  await click('Clear history');
  await see('No recipes in this history view');
  await click('Recently viewed');
  await see('Open a recipe to see it here.');
  console.log('PASS ratings, review edits, deletion and private history across sign-in');
  await click('All recipes');
  await page.getByLabel('Recipe or ingredient').fill('Paneer Bhurji');
  await page.getByLabel('Ready to cook only').check();
  await click('Search');
  await see('No recipes found');
  await click('Clear filters');
  await page.locator('article').first().waitFor();
  await fits();
  assert.deepEqual(errors, []);
  console.log('PASS simulated camera upload, provider failure and manual recovery through import');
} finally {
  await browser?.close();
  server.close();
  try {
    if (mongoose.connection.name === dbName && mongoose.connection.readyState === 1) {
      await mongoose.connection.dropDatabase();
    }
  } finally {
    await mongoose.disconnect();
  }
}
