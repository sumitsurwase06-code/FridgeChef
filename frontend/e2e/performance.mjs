import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { preview } from 'vite';

// Use the existing production build, with no backend or real session.
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } });
let browser;
try {
  const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
  browser = await chromium.launch({ channel: 'chrome' });
  // Observe document requests directly. The service worker has a separate offline test.
  const page = await browser.newPage({ serviceWorkers: 'block' });
  page.setDefaultTimeout(10000);
  const requests = [];
  let failDownload = true;
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname.startsWith('/api/')) return route.fulfill({ status: 401, json: {} });
    requests.push(url.pathname);
    if (failDownload && url.pathname.startsWith('/assets/LoginPage-')) return route.abort();
    return route.continue();
  });
  const framework = page.waitForResponse(response => response.url().includes('/assets/framework-'));
  const home = await page.goto(origin);
  await page.locator('h1').first().waitFor();
  assert.equal(home.headers()['cache-control'], 'no-cache');
  assert.match((await framework).headers()['cache-control'], /immutable/);
  assert(!requests.some(path => /^\/assets\/(LoginPage|RecipeDialog)-/.test(path)));
  await page.goto(origin + '/login');
  const reload = page.getByRole('button', { name: 'Reload page' });
  await reload.waitFor();
  assert(requests.some(path => path.startsWith('/assets/LoginPage-')));
  assert.equal(requests.filter(path => path === '/login').length, 1);
  failDownload = false;
  await reload.click();
  await page.locator('#login-email').waitFor();
  assert.equal(requests.filter(path => path === '/login').length, 2);
  console.log('PASS cache headers, lazy login download and manual recovery after failed import');
} finally {
  await browser?.close();
  await server.close();
}
