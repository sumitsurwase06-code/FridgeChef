import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const folder = fileURLToPath(new URL('../dist/', import.meta.url));
const html = await readFile(folder + 'index.html', 'utf8');
const assets = await readdir(folder + 'assets');
const entry = [...html.matchAll(/(?:src|href)="\/assets\/([^"]+\.js)"/g)].map(match => match[1]);

async function measure(names) {
  let bytes = 0;
  let gzip = 0;
  for (const name of names) {
    const content = await readFile(folder + 'assets/' + name);
    bytes += content.length;
    if (name.endsWith('.js')) gzip += gzipSync(content).length;
  }
  return { files: names.length, bytes, ...(gzip && { gzip }) };
}

const scripts = assets.filter(name => name.endsWith('.js'));
const photos = assets.filter(name => name.endsWith('.webp'));
const initial = await measure(entry);
const total = await measure(scripts);
const full = await measure(photos.filter(name => !name.startsWith('thumb-')));
const thumbnails = await measure(photos.filter(name => name.startsWith('thumb-')));
console.table({ initial, total, full, thumbnails });

assert(initial.files > 0 && initial.bytes < 500000, 'Review the startup scripts and module preloads');
assert(total.bytes < 1000000, 'Review the combined JS bundles');
assert(full.files > 0 && full.files === thumbnails.files, 'Check recipe image generation');
assert(scripts.some(name => name.startsWith('RecipeDialog-')), 'Recipe details should load on demand');
