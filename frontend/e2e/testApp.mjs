import { cachePolicy } from '../cachePolicy.js';
import { readFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { launchBrowser } from './browsers.mjs';
import { build } from 'vite';

export async function withTestApp(run, { launch = true } = {}) {
  // Build into memory, leaving both the developer's dist and .env files untouched.
  process.chdir(fileURLToPath(new URL('../', import.meta.url)));
  process.env.VITE_API_BASE_URL = '/api/v1';
  const bundle = await build({ build: { write: false }, envDir: false, logLevel: 'error' });
  const files = new Map(bundle.output.map(file => ['/' + file.fileName, file.code ?? file.source]));
  for (const name of ['pantry', 'recipes', 'guided-cooking']) {
    for (const width of [375, 1360]) {
      const path = '/tour-' + name + '-' + width + '.webp';
      files.set(path, await readFile('public' + path));
    }
  }
  const mongoose = createRequire(new URL('../../backend/package.json', import.meta.url))('mongoose');
  const dbName = 'fridgechef_e2e_' + new mongoose.Types.ObjectId();
  const uri = 'mongodb://127.0.0.1:27017/' + dbName;
  let api;
  let browser;
  const server = createServer((req, res) => {
    const path = new URL(req.url, 'http://localhost').pathname;
    if (path.startsWith('/api/')) return api(req, res);
    const file = files.has(path) ? path : '/index.html';
    res.setHeader('Cache-Control', cachePolicy(path, files.has(path)));
    res.setHeader('Content-Type', file.endsWith('.js') ? 'text/javascript' :
      file.endsWith('.css') ? 'text/css' : file.endsWith('.webp') ? 'image/webp' : file.endsWith('.jpg') ? 'image/jpeg' : 'text/html; charset=utf-8');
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
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
    api = createApp({ isTest: true, corsOrigins: [origin] });
    if (launch) browser = await launchBrowser('chrome', true);
    await run({ browser, origin, files, mongoose });
  } finally {
    try {
      await browser?.close();
    } finally {
      server.close();
      try {
        if (mongoose.connection.name === dbName && mongoose.connection.readyState === 1) {
          await mongoose.connection.dropDatabase();
        }
      } finally {
        await mongoose.disconnect();
      }
    }
  }
}
