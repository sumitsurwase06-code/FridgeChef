import { fork } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { mkdir, writeFile } from 'node:fs/promises';
import { monitorEventLoopDelay } from 'node:perf_hooks';
import { URL } from 'node:url';
import mongoose from 'mongoose';
import { distribution } from './metrics.js';

const db = 'fridgechef_load_' + new mongoose.Types.ObjectId();
const uri = 'mongodb://127.0.0.1:27017/' + db;
Object.assign(process.env, {
  NODE_ENV: 'test', MONGODB_URI: uri, JWT_ACCESS_SECRET: randomBytes(32).toString('hex'),
  GEMINI_API_KEY: '', BCRYPT_WORK_FACTOR: '4', ACCESS_TOKEN_TTL: '15m',
});
const { createApp } = await import('../../src/app.js');
const { register } = await import('../../src/services/auth/authService.js');
const { PantryItem } = await import('../../src/models/PantryItem.js');
const { IngredientScan } = await import('../../src/models/IngredientScan.js');
const { seedCatalog } = await import('../../src/services/recipe/seedCatalog.js');
const stages = [1, 5, 10];
const cycles = 10;
const report = { started: new Date(), node: process.version, cycles, stages: [] };
const mib = bytes => Number((bytes / 1048576).toFixed(2));
let server;

async function fixture(i) {
  const { user, accessToken } = await register({
    fullName: 'Performance Tester', email: 'load' + i + '@example.com', password: randomBytes(24).toString('hex'),
  });
  const names = ['Rice', 'Tomato', 'Paneer', 'Onion', 'Salt', 'Cumin', 'Turmeric', 'Milk'];
  const batches = await PantryItem.insertMany(Array.from({ length: 24 }, (_, index) => ({
    userId: user.id, name: names[index % names.length], unit: index % names.length === 7 ? 'ml' : 'g',
    quantity: 500, storageLocation: index % 2 ? 'refrigerator' : 'pantry',
  })));
  await IngredientScan.insertMany(Array.from({ length: 40 }, (_, index) => ({
    userId: user.id, source: 'manual', status: 'confirmed',
    confirmedIngredients: [{ itemId: String(index), name: 'Rice', normalizedName: 'Rice', category: 'grain' }],
  })));
  return { id: user.id, token: accessToken, batch: batches[0].id, quantity: 500, version: 0 };
}

async function measure(accounts, rounds) {
  const commands = [];
  const driver = mongoose.connection.getClient();
  const record = event => commands.push(event.duration);
  driver.on('commandSucceeded', record);
  const delay = monitorEventLoopDelay({ resolution: 10 });
  delay.enable();
  const start = process.memoryUsage();
  let peakRss = start.rss, peakHeap = start.heapUsed;
  function sample() {
    const { rss, heapUsed } = process.memoryUsage();
    peakRss = Math.max(peakRss, rss);
    peakHeap = Math.max(peakHeap, heapUsed);
  }
  const timer = globalThis.setInterval(sample, 50);
  const cpu = process.cpuUsage();
  const client = fork(new URL('./client.js', import.meta.url), [], { env: { NODE_ENV: 'test' } });
  const deadline = setTimeout(() => client.kill(), 120000);
  const stopped = once(client, 'exit');
  let stage;
  let exitCode;
  try {
    const result = new Promise((resolve, reject) => {
      client.once('message', resolve);
      client.once('error', reject);
      client.once('exit', () => reject(new Error('Load client stopped before reporting')));
    });
    client.send({ port: server.address().port, accounts, cycles: rounds });
    const metrics = await result;
    const usage = process.cpuUsage(cpu);
    sample();
    stage = {
      users: accounts.length, ...metrics,
      mongo: distribution(commands),
      server: { startRssMiB: mib(start.rss), peakRssMiB: mib(peakRss), peakHeapMiB: mib(peakHeap),
        cpuMs: Math.round((usage.user + usage.system) / 1000),
        loopDelayP95Ms: Number((delay.percentile(95) / 1e6).toFixed(2)) },
    };
  } finally {
    globalThis.clearInterval(timer);
    delay.disable();
    driver.off('commandSucceeded', record);
    try {
      [exitCode] = await stopped;
    } finally {
      clearTimeout(deadline);
    }
  }
  if (exitCode !== 0) throw new Error('Load client failed to exit cleanly');
  return stage;
}

async function checkStock(accounts, rounds) {
  for (const account of accounts) {
    account.quantity -= rounds;
    account.version += rounds;
    const item = await PantryItem.findById(account.batch).lean();
    if (item?.quantity !== account.quantity || item.__v !== account.version) return false;
  }
  return true;
}

try {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000, monitorCommands: true });
  report.recipes = (await seedCatalog()).inserted;
  await Promise.all(Object.values(mongoose.models).map(model => model.init()));
  const accounts = [];
  for (let i = 0; i < Math.max(...stages); i++) accounts.push(await fixture(i));
  server = createApp({ isTest: true }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  // Discard warm-up timings and verify that the first stock change persisted.
  const warm = await measure(accounts.slice(0, 1), 1);
  if (warm.failures || !await checkStock(accounts.slice(0, 1), 1)) {
    console.table(warm.routes);
    throw new Error('Warm-up failed: ' + JSON.stringify(warm.errors));
  }
  for (const users of stages) {
    const active = accounts.slice(0, users);
    const result = await measure(active, cycles);
    result.stockVerified = await checkStock(active, cycles);
    report.stages.push(result);
    console.log('Concurrent users', users);
    console.table(result.routes);
    console.log('Successful requests/s', result.successfulPerSecond, 'MongoDB p95 ms', result.mongo.p95Ms,
      'Peak RSS MiB', result.server.peakRssMiB, 'Stock verified', result.stockVerified);
    if (result.failures || !result.stockVerified || result.count !== users * cycles * 5) {
      process.exitCode = 1;
      break;
    }
  }
  report.completed = new Date();
  const folder = new URL('../../performance-results/', import.meta.url);
  await mkdir(folder, { recursive: true });
  await writeFile(new URL('latest.json', folder), JSON.stringify(report, null, 2));
  console.log('Report saved to backend/performance-results/latest.json');
} finally {
  try {
    if (server?.listening) {
      const closed = once(server, 'close');
      server.close();
      server.closeAllConnections();
      await closed;
    }
    if (mongoose.connection.readyState === 1 && mongoose.connection.name === db) {
      await mongoose.connection.dropDatabase();
      console.log('Temporary database removed.');
    }
  } finally {
    await mongoose.disconnect();
  }
}
