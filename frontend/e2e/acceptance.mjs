import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { withTestApp } from './testApp.mjs';

await withTestApp(async ({ browser, origin }) => {
  const { createInitialAdmin } = await import('../../backend/src/services/auth/createAdmin.js');
  const { register } = await import('../../backend/src/services/auth/authService.js');
  const { User } = await import('../../backend/src/models/User.js');
  const { signAccessToken } = await import('../../backend/src/services/auth/tokenService.js');
  const password = randomBytes(18).toString('hex') + 'Aa1!';
  const fullName = 'Kitchen Tester';
  const email = 'tester@example.com';
  const owner = 'owner@example.com';
  await createInitialAdmin({ fullName, email: owner, password, confirmPassword: password });
  const adminToken = signAccessToken(await User.findOne({ email: owner })).token;
  const member = await register({ fullName, email, password });
  const other = await register({ fullName, email: 'other@example.com', password });
  await User.updateOne({ email }, { onboardingCompleted: true });

  async function api(token, path, status, body) {
    const result = await fetch(origin + '/api/v1' + path, {
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      method: body ? 'POST' : 'GET', body: JSON.stringify(body),
    });
    assert.equal(result.status, status, path + ' returned ' + result.status);
    return (await result.json()).data;
  }
  async function login(address, path, width) {
    const page = await browser.newPage({ baseURL: origin, serviceWorkers: 'block', viewport: { width, height: 850 } });
    page.setDefaultTimeout(15000);
    await page.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    await page.goto(path);
    await page.fill('#login-email', address);
    await page.fill('#login-password', password);
    await page.getByRole('button', { name: 'Sign In', exact: true }).click();
    await page.waitForURL('**' + path);
    return page;
  }
  const sample = { scenario: 'Account', outcome: 'blocked', device: 'Phone', browser: 'Chrome', notes: '' };
  await api(member.accessToken, '/admin/feedback', 403);
  await api(member.accessToken, '/feedback', 400, sample);
  const tester = await login(email, '/app/settings', 375);
  await tester.getByRole('link', { name: 'Tester feedback' }).click();
  await tester.locator('select[name=device]').selectOption('Phone');
  await tester.locator('select[name=browser]').selectOption('Chrome');
  await tester.locator('select[name=outcome]').selectOption('blocked');
  await tester.locator('textarea[name=notes]').fill('Sample preferences missing');
  tester.once('dialog', dialog => dialog.dismiss());
  await tester.locator('select:not([name])').filter({ hasText: 'Pantry' }).selectOption('Pantry');
  assert.equal(await tester.locator('textarea[name=notes]').inputValue(), 'Sample preferences missing');
  assert.ok(await tester.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  await tester.getByText('Submit feedback', { exact: true }).click();
  await tester.getByText('Needs review', { exact: true }).waitFor();
  await api(member.accessToken, '/feedback', 409, { ...sample, notes: 'Duplicate' });
  assert.deepEqual((await api(other.accessToken, '/feedback', 200)).reports, []);
  const [report] = (await api(adminToken, '/admin/feedback', 200)).reports;
  assert.equal(report.priority, 1);
  assert.ok(!('userId' in report));
  const admin = await login(owner, '/admin', 1360);
  await admin.getByRole('button', { name: 'Tester feedback' }).click();
  await admin.getByText('Sample preferences missing').waitFor();
  await admin.locator('select[name=status]').selectOption('retest');
  await admin.locator('textarea[name=response]').fill('Please check your preferences again.');
  await admin.getByText('Save review', { exact: true }).click();
  await admin.getByText('Ready to retest (1)').waitFor();
  const review = { priority: 1, response: 'Try again', status: 'retest', revision: 0 };
  await api(adminToken, '/admin/feedback/' + report._id, 409, review);
  const path = '/feedback/' + report._id + '/retest';
  await api(other.accessToken, path, 409, { revision: 1, resolved: true, notes: '' });
  await api(member.accessToken, path, 200, { revision: 1, resolved: false, notes: 'Still missing' });
  assert.equal((await api(adminToken, '/admin/feedback', 200)).reports[0].retestNotes, 'Still missing');
  await api(adminToken, '/admin/feedback/' + report._id, 200, { ...review, revision: 2 });
  await tester.reload();
  await tester.locator('select[name=outcome]').selectOption('passed');
  await tester.getByText('Submit retest', { exact: true }).click();
  await tester.getByText('Fix confirmed', { exact: true }).waitFor();
  assert.equal((await api(adminToken, '/admin/feedback', 200)).counts.verified, 1);
  await api(member.accessToken, '/feedback', 201, { ...sample, scenario: 'Pantry', outcome: 'passed' });
  assert.equal((await api(adminToken, '/admin/feedback?status=passed', 200)).reports[0].scenario, 'Pantry');
  console.log('Feedback submission, privacy, triage, reopening and confirmation passed.');
});
