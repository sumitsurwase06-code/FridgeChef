import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { browserNames, launchBrowser } from './browsers.mjs';
import { preview } from 'vite';
import { publicChecks } from './publicChecks.mjs';

const requested = browserNames(process.argv.slice(2));
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } });
const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
const folder = 'ui-audit/verification';
const results = [];

async function visit(browser, name, mobile, slow) {
  const viewport = mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 };
  const page = await browser.newPage({
    viewport, hasTouch: mobile, isMobile: mobile && name !== 'firefox',
    reducedMotion: 'reduce', serviceWorkers: 'block',
  });
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.pathname.startsWith('/api/')) return route.fulfill({ status: 401, json: {} });
    return url.origin === origin ? route.continue() : route.abort();
  });
  if (slow) {
    const session = await page.context().newCDPSession(page);
    await session.send('Network.enable');
    await session.send('Network.emulateNetworkConditions', {
      offline: false, latency: 200, downloadThroughput: 200000, uploadThroughput: 93750,
    });
  }
  const label = name + '-' + viewport.width + (slow ? '-slow' : '');
  await page.goto(origin, { waitUntil: 'commit' });
  await page.locator('main h1').waitFor();
  const readyMs = await page.evaluate(() => Math.round(performance.now()));
  assert(readyMs < (slow ? 12000 : 5000), label + ' heading exceeded time budget');
  await page.waitForLoadState('load');
  await page.screenshot({ path: folder + '/' + label + '.png', animations: 'disabled' });
  const fcpMs = await page.evaluate(() => {
    const paint = performance.getEntriesByName('first-contentful-paint')[0];
    return paint ? Math.round(paint.startTime) : null;
  });
  async function checkLayout() {
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth &&
      document.querySelectorAll('main h1').length === 1), label + ' layout');
  }
  await checkLayout();
  if (mobile) {
    const toggle = page.getByRole('button', { name: 'Open navigation menu' });
    await toggle.tap();
    await page.locator('#mobile-navigation-menu').waitFor();
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Open navigation menu');
    await toggle.tap();
    await page.locator('#mobile-navigation-menu a[href="/login"]').tap();
  } else {
    await page.locator('header a[href="/login"]').press('Enter');
  }
  await page.locator('#login-email').waitFor();
  await checkLayout();
  if (!slow) {
    await publicChecks({
      go: path => page.goto(origin + path),
      click: selector => mobile ? page.locator(selector).tap() : page.locator(selector).click(),
      wait: predicate => page.waitForFunction(predicate),
    });
  } else {
    await page.goto(origin + '/register');
  }
  await page.locator('#register-name').waitFor();
  await checkLayout();
  assert.deepEqual(errors, []);
  await page.context().close();
  results.push({ label, version: browser.version(), readyMs, fcpMs });
  console.log('PASS', label, { readyMs, fcpMs });
}

try {
  await mkdir(folder, { recursive: true });
  for (const name of requested) {
    let browser;
    try {
      browser = await launchBrowser(name);
      await visit(browser, name, false, false);
      await visit(browser, name, true, false);
      if (name === 'chrome') await visit(browser, name, true, true);
    } catch (error) {
      console.error(name, error);
      process.exitCode = 1;
    } finally {
      await browser?.close();
    }
  }
  await writeFile(folder + '/metrics.json', JSON.stringify(results, null, 2));
} finally {
  await server.close();
}
