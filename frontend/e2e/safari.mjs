import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { publicChecks } from './publicChecks.mjs';
import { withTestApp } from './testApp.mjs';

// Use a locally started safaridriver. Never change the system's automation permissions.
async function command(path, body, method = 'POST') {
  const response = await fetch('http://127.0.0.1:4444/session' + path, {
    method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    signal: AbortSignal.timeout(30000),
  });
  const { value } = await response.json();
  if (!response.ok) throw new Error(value?.message || 'Safari WebDriver failed');
  return value;
}

if (process.platform !== 'darwin') {
  console.error('Native Safari requires macOS with safaridriver listening on port 4444.');
  process.exitCode = 1;
} else {
  const session = await command('', { capabilities: { alwaysMatch: { browserName: 'safari' } } });
  const root = '/' + encodeURIComponent(session.sessionId);
  try {
    assert.equal(session.capabilities.browserName.toLowerCase(), 'safari');
    await command(root + '/timeouts', { implicit: 10000 });
    await withTestApp(async ({ origin }) => {
      await publicChecks({
        go: path => command(root + '/url', { url: origin + path }),
        click: async selector => {
          const element = await command(root + '/element', { using: 'css selector', value: selector });
          const id = element['element-6066-11e4-a52e-4f735466cecf'];
          await command(root + '/element/' + encodeURIComponent(id) + '/click', {});
        },
        wait: async predicate => {
          const until = Date.now() + 15000;
          const script = 'return (' + predicate.toString() + ')()';
          while (Date.now() < until) {
            if (await command(root + '/execute/sync', { script, args: [] })) return;
            await delay(100);
          }
          throw new Error('Safari timed out waiting for ' + predicate);
        },
      });
    }, { launch: false });
    console.log('PASS native Safari', session.capabilities.browserVersion, 'public checks');
  } finally {
    await command(root, undefined, 'DELETE');
  }
}
