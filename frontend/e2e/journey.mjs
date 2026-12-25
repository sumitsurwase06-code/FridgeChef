import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { withTestApp } from './testApp.mjs';
import { browserNames, launchBrowser } from './browsers.mjs';
import { mkdir, writeFile } from 'node:fs/promises';

async function journey(browser, origin, mobile, name) {
  const label = name + (mobile ? '-mobile' : '-desktop');
  const email = label + '@example.com';
  const password = randomBytes(18).toString('hex') + 'Aa!';
  const date = '2031-04-01';
  const page = await browser.newPage({
    baseURL: origin, serviceWorkers: 'block', hasTouch: mobile, isMobile: mobile && name !== 'firefox',
    viewport: mobile ? { width: 375, height: 812 } : { width: 1360, height: 950 },
  });
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => {
    if (response.status() >= 500) errors.push(response.status() + ' ' + new URL(response.url()).pathname);
  });
  await page.route('**/*', route => new URL(route.request().url()).origin === origin
    ? route.continue() : route.abort());
  const button = (name, scope = page) => scope.getByRole('button', { name, exact: true });
  const press = locator => mobile ? locator.tap() : locator.click();
  const click = name => press(button(name));
  const see = text => page.getByText(text, { exact: true }).first().waitFor();
  const nav = async name => {
    if (mobile) await click('Toggle application navigation');
    await press(button(name, page.getByRole('complementary', { name: 'Application sidebar' })));
  };
  const checkpoint = async message => {
    assert.deepEqual(errors, []);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), message + ' overflow');
    console.log('PASS', label, message);
  };

  try {
    await page.goto('/');
    await press(page.locator('main a[href="/register"]').first());
    for (const [field, value] of Object.entries({
      name: 'Journey Tester', email, password, 'confirm-password': password,
    })) await page.fill('#register-' + field, value);
    await click('Create Account');
    for (let step = 1; step <= 4; step++) {
      await see('Step ' + step + ' of 5');
      await click('Continue');
    }
    await click('Complete Setup');
    await see('Add an ingredient to start tracking your pantry.');
    await checkpoint('registration and onboarding');

    await nav('Scan Ingredients');
    await press(page.getByRole('tab', { name: 'Manual Entry' }));
    await page.fill('#ing-name-0', 'Paneer');
    await page.selectOption('#ing-cat-0', 'dairy');
    await page.fill('#ing-qty-0', '500');
    await page.selectOption('#ing-unit-0', 'g');
    await click('Confirm Ingredients');
    await click('Add to Pantry');
    await click('Import selected (1)');
    await see('1 of 1 added to pantry');
    await press(page.getByText('View My Pantry', { exact: true }));
    await see('500 g');
    await checkpoint('manual ingredient confirmation and pantry import');

    await nav('Explore Recipes');
    await click('All recipes');
    await page.getByLabel('Recipe or ingredient').fill('Paneer Bhurji');
    await click('Search');
    await click('Open Paneer Bhurji');
    const dialog = page.getByRole('dialog');
    await dialog.locator('img').evaluate(image => image.decode());
    assert(await dialog.evaluate(node => node.scrollWidth <= node.clientWidth), 'Recipe dialog overflow');
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
    await click('Open Paneer Bhurji');
    await press(button('Save Paneer Bhurji', dialog));
    await button('Remove Paneer Bhurji from saved recipes', dialog).waitFor();
    await click('Close recipe');
    await nav('Meal Planner');
    await page.getByLabel('Planner date').fill(date);
    await click('Add meal on ' + date);
    await page.getByLabel('Saved recipes only').check();
    await click('Choose Paneer Bhurji');
    await page.getByLabel('Servings', { exact: true }).fill('2');
    await click('Schedule meal');
    await see('Meal scheduled.');
    await page.reload();
    await see('Paneer Bhurji');
    assert.equal(await page.getByLabel('Planner date').inputValue(), date);
    await checkpoint('recipe discovery, bookmark and saved meal plan');

    await nav('Saved Recipes');
    await click('Open Paneer Bhurji');
    await see('Ingredients for 2 servings');
    await click('Start cooking');
    const heading = page.getByRole('heading', { name: /^Step 1 of \d+$/ });
    const steps = Number((await heading.innerText()).split(' ').at(-1));
    assert(steps > 1);
    await click('Next step');
    await see('Step 2 of ' + steps);
    await click('Pause & exit');
    await see('Cooking paused');
    await nav('Sign Out');
    await page.waitForURL(origin + '/');
    await page.goto('/app');
    await page.waitForURL('**/login');
    await page.fill('#login-email', email);
    await page.fill('#login-password', password);
    await click('Sign In');
    await press(page.getByRole('link', { name: 'Return to cooking' }));
    await see('Step 2 of ' + steps);
    await click('Resume');
    for (let step = 3; step <= steps; step++) {
      await click('Next step');
      await see('Step ' + step + ' of ' + steps);
    }
    await click('Finish');
    await see('Cooking complete');
    await checkpoint('protected route, sign-in, resume and cooking completion');

    await page.getByLabel('Meal date').fill(date);
    await page.getByLabel('Servings eaten').fill('1.25');
    await click('Log to food diary');
    await see('Saved to food diary');
    await click('Confirm deduction');
    await see('Pantry update summary');
    await page.reload();
    await see('Pantry update summary');
    await see('Saved to food diary');
    assert.equal(await button('Confirm deduction').count(), 0);
    assert.equal(await button('Log to food diary').count(), 0);
    await press(page.getByRole('link', { name: 'View food diary' }));
    await button('Edit Paneer Bhurji').waitFor();
    await page.getByText(/1\.25 servings/).waitFor();
    assert.equal(await page.getByLabel('Diary date').inputValue(), date);
    assert.equal(await button('Edit Paneer Bhurji').count(), 1);
    await nav('My Pantry');
    await see('300 g');
    await page.reload();
    await see('300 g');
    await see('1 batch');
    assert.equal(await page.getByRole('article').filter({ hasText: 'Paneer' }).count(), 1);
    await checkpoint('single diary entry and 200 g pantry deduction after reload');
  } finally {
    await page.context().close();
  }
}

const names = browserNames(process.argv.slice(2));
await withTestApp(async ({ origin }) => {
  const { seedCatalog } = await import('../../backend/src/services/recipe/seedCatalog.js');
  const { seedNutrition } = await import('../../backend/src/services/nutrition/seedNutrition.js');
  await seedNutrition();
  await seedCatalog();
  const results = [];
  await mkdir('ui-audit', { recursive: true });
  for (const name of names) {
    let browser;
    try {
      browser = await launchBrowser(name);
      for (const mobile of [false, true]) {
        const row = { name, version: browser.version(), mobile, status: 'failed' };
        results.push(row);
        try {
          await journey(browser, origin, mobile, name);
          row.status = 'passed';
        } catch (error) {
          process.exitCode = 1;
          console.error(name, mobile ? 'mobile' : 'desktop', error.message);
        }
      }
    } catch (error) {
      results.push({ name, status: 'launch failed' });
      console.error(name, error.message.split('\n')[0]);
      process.exitCode = 1;
    } finally {
      await browser?.close();
    }
  }
  console.table(results);
  await writeFile('ui-audit/browser-journeys.json', JSON.stringify(results, null, 2));
}, { launch: false });
