import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { preview } from 'vite';

const server = await preview({ preview: { host: '127.0.0.1', port: 0 } });
let browser;
try {
  const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
  browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage();
  page.setDefaultTimeout(7000);
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname.startsWith('/api/')) return route.fulfill({ status: 401, json: {} });
    return route.continue();
  });
  for (const width of [320, 1360]) {
    await page.setViewportSize({ width, height: 850 });
    await page.goto(origin);
    for (const name of ['Check your pantry', 'Find a recipe', 'Cook step by step']) {
      const button = page.getByRole('button', { name: new RegExp(name) });
      await button.focus();
      await button.press('Enter');
      assert.equal(await button.getAttribute('aria-pressed'), 'true');
      const img = page.locator('#tour-image img');
      await img.scrollIntoViewIfNeeded();
      await img.evaluate(image => image.decode());
      assert.equal(await img.evaluate(image => image.naturalWidth), width === 320 ? 375 : 1360);
    }
    const summary = page.locator('summary').first();
    await summary.press('Enter');
    await page.locator('details[open]').first().waitFor();
    for (const [path, title] of [['privacy', 'Privacy policy'], ['terms', 'Terms and conditions'], ['support', 'Contact and support']]) {
      await page.locator('footer a[href="/' + path + '"]').click();
      await page.getByRole('heading', { level: 1, name: title }).waitFor();
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    await page.locator('main a[href="/#faq"]').click();
    await page.waitForFunction(() => document.activeElement.id === 'faq');
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    console.log('PASS landing tour, FAQ and public routes at ' + width + 'px');
  }
} finally {
  await browser?.close();
  server.httpServer.close();
}
