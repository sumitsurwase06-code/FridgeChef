import assert from 'node:assert/strict';
import { fork } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { cp, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { URL } from 'node:url';
import { freePort, startDatabase } from './database.js';

const port = await freePort();
const secret = randomBytes(32).toString('hex');
const root = await mkdtemp(join(tmpdir(), 'fridgechef-recovery-'));
const source = join(root, 'source');
const backup = join(root, 'backup');
const restored = join(root, 'restored');
let api, stopDatabase, base, token;

async function startApi() {
  api = fork(new URL('./server.js', import.meta.url), [], {
    cwd: root, windowsHide: true,
    env: {
      NODE_ENV: 'test', JWT_ACCESS_SECRET: secret, GEMINI_API_KEY: '', BCRYPT_WORK_FACTOR: '4',
      MONGODB_URI: 'mongodb://127.0.0.1:' + port + '/recovery',
    },
  });
  const [httpPort] = await Promise.race([
    once(api, 'message'),
    once(api, 'exit').then(() => { throw new Error('API exited before startup'); }),
  ]);
  base = 'http://127.0.0.1:' + httpPort + '/api/v1';
}

async function stopApi() {
  if (!api || api.exitCode !== null || api.signalCode) return;
  const exited = once(api, 'exit');
  if (api.connected) api.disconnect();
  const timeout = setTimeout(() => api.kill(), 15000);
  try {
    const [code] = await exited;
    assert.equal(code, 0, 'API did not exit cleanly');
  } finally {
    clearTimeout(timeout);
  }
}

async function stopMongo() {
  const close = stopDatabase;
  stopDatabase = null;
  await close?.();
}

function send(url, body) {
  return globalThis.fetch(url, {
    method: body ? 'POST' : 'GET', redirect: 'error', signal: globalThis.AbortSignal.timeout(9000),
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) },
    body: JSON.stringify(body),
  });
}

async function request(path, status = 200, body) {
  const response = await send(base + path, body);
  const payload = await response.json();
  assert.equal(response.status, status, path + ' returned ' + response.status + ' ' + (payload.error?.code ?? ''));
  assert.equal(payload.success, status < 400);
  return payload.data ?? payload.error;
}

async function readiness(expected) {
  const end = Date.now() + 35000;
  do {
    const response = await send(base + '/ready');
    const payload = await response.json();
    if (response.status === expected) {
      if (expected === 503) assert.equal(payload.error.code, 'DATABASE_UNAVAILABLE');
      else assert.equal(payload.data.database.connected, true);
      return;
    }
    await sleep(500);
  } while (Date.now() < end);
  throw new Error('Readiness did not reach ' + expected);
}

async function loseResponse(path, body) {
  // Wait for the real API to acknowledge the write, then cut the downstream connection.
  let committed = false;
  const proxy = createServer(async (req, res) => {
    try {
      let incoming = '';
      for await (const chunk of req) incoming += chunk;
      const response = await send(base + path, JSON.parse(incoming));
      committed = response.status === 200 && (await response.json()).success;
    } finally {
      res.destroy();
    }
  }).listen(0, '127.0.0.1');
  await once(proxy, 'listening');
  try {
    await assert.rejects(send('http://127.0.0.1:' + proxy.address().port, body), { name: 'TypeError' });
    assert.equal(committed, true, 'Write must have been acknowledged upstream');
  } finally {
    proxy.close();
    proxy.closeAllConnections();
  }
}

try {
  await mkdir(source);
  stopDatabase = await startDatabase(source, port);
  await startApi();
  await readiness(200);
  const password = randomBytes(20).toString('hex') + 'Aa!';
  const credentials = { email: 'recovery@example.com', password };
  const account = await request('/auth/register', 201, {
    ...credentials, fullName: 'Recovery Tester', confirmPassword: password,
  });
  token = account.accessToken;
  const { item } = await request('/pantry', 201, { name: 'Milk', category: 'dairy', quantity: 500, unit: 'ml' });
  const path = '/pantry/' + item.id;
  const consume = { version: item.version, action: 'consume', quantity: 100 };
  async function verify(quantity, version) {
    const { item: current } = await request(path);
    assert.equal(current.userId, account.user.id);
    assert.equal(current.quantity, quantity);
    assert.equal(current.version, version);
    assert.equal((await request('/pantry/dashboard')).summary.totalItems, 1);
  }
  await loseResponse(path + '/stock', consume);
  assert.equal((await request(path + '/stock', 409, consume)).code, 'PANTRY_ITEM_CONFLICT');
  await verify(400, 1);
  console.log('PASS lost response after commit and duplicate deduction prevention');

  await stopMongo();
  await readiness(503);
  assert.equal((await request('/health')).status, 'healthy');
  assert.equal((await request(path + '/stock', 503, { ...consume, version: 1 })).code, 'DATABASE_UNAVAILABLE');
  console.log('PASS database downtime, liveness and rejection of unavailable writes');

  await cp(source, backup, { recursive: true, force: false, errorOnExist: true });
  const started = Date.now();
  stopDatabase = await startDatabase(source, port);
  await readiness(200);
  await verify(400, 1);
  console.log('PASS reconnection without API restart in', Date.now() - started, 'ms');
  await request(path + '/stock', 200, { ...consume, version: 1 });
  await verify(300, 2);
  await stopApi();
  await startApi();
  await verify(300, 2);
  console.log('PASS API process restart preserves session and post-backup changes');

  await stopApi();
  await stopMongo();
  await cp(backup, restored, { recursive: true, force: false, errorOnExist: true });
  stopDatabase = await startDatabase(restored, port);
  await startApi();
  token = null;
  token = (await request('/auth/login', 200, credentials)).accessToken;
  await verify(400, 1);
  await request(path + '/stock', 200, { ...consume, version: 1 });
  await verify(300, 2);
  console.log('PASS cold backup restored to a separate directory, login, original snapshot and new write');
} catch (error) {
  console.error('Recovery check failed:', error.message);
  process.exitCode = 1;
} finally {
  try {
    await stopApi();
  } finally {
    await stopMongo();
    // Only the unique directory returned by mkdtemp belongs to this run.
    await rm(root, { recursive: true, force: true, maxRetries: 4, retryDelay: 250 });
  }
}
