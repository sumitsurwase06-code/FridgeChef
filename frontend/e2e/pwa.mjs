import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { preview } from 'vite';

const server = await preview({ preview: { host: '127.0.0.1', port: 0 } });
let browser;
try {
  const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
  browser = await chromium.launchPersistentContext('', { channel: 'chrome', viewport: { width: 320, height: 640 } });
  const context = browser;
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  await page.goto(origin, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  const client = await context.newCDPSession(page);
  const { installabilityErrors } = await client.send('Page.getInstallabilityErrors');
  assert.deepEqual(installabilityErrors, []);
  await page.evaluate(() => {
    const event = new Event('beforeinstallprompt', { cancelable: true });
    event.prompt = () => { window.prompted = true; };
    window.dispatchEvent(event);
  });
  const install = page.getByRole('button', { name: 'Install FridgeChef' });
  await install.click();
  assert(await page.evaluate(() => window.prompted));
  await install.waitFor({ state: 'hidden' });

  await context.setOffline(true);
  const response = await page.goto(origin + '/login?probe=private-marker');
  assert.equal(response.status(), 503);
  assert.equal(response.headers()['cache-control'], 'no-store');
  await page.getByText('You’re offline').waitFor();
  assert(!(await page.content()).includes('private-marker'));
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await context.setOffline(false);
  await page.getByText('Try again').click();
  await page.locator('input[type=password]').first().waitFor();
  assert.equal(page.url(), origin + '/login?probe=private-marker');
  await context.setOffline(true);
  assert(await page.evaluate(() => fetch('/api/v1/pantry').then(() => false, () => true)));
  assert.deepEqual(await page.evaluate(() => caches.keys()), []);
  console.log('PASS installability, simulated install offer, offline layout, retry and cache isolation');
} finally {
  await browser?.close();
  server.httpServer.close();
}
