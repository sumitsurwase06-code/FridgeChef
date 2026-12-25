import { AsyncLocalStorage } from 'node:async_hooks';
import mongoose from 'mongoose';

export const Directory = mongoose.model('IngredientDirectory', new mongoose.Schema({
  _id: String, revision: Number,
  entries: [{ _id: false, name: String, category: String, unit: String, aliases: [String], disabled: [String] }],
}));
const context = new AsyncLocalStorage();
export const directory = () => context.getStore();

// A single shared reference snapshot per process. The database checks the revision
// on every request so updates from another server are visible without waiting for a TTL.
let cached;
const empty = { revision: 0, aliases: new Map(), entries: new Map() };

async function readDirectory() {
  if (Directory.db.readyState !== 1) return empty;
  const db = Directory.db.db;
  const previous = cached?.db === db ? cached.value : null;
  const [snapshot] = await Directory.aggregate([
    { $match: { _id: 'catalog' } },
    { $project: {
      revision: 1,
      entries: previous ? { $cond: [{ $eq: ['$revision', previous.revision] }, 0, '$entries'] } : 1,
    } },
  ]);
  if (!snapshot) {
    cached = undefined;
    return empty;
  }
  if (previous && snapshot.revision === previous.revision) return previous;
  const aliases = new Map();
  const entries = new Map();
  for (const entry of snapshot.entries) {
    entries.set(entry.name, entry);
    for (const key of [entry.name, ...entry.aliases]) aliases.set(key.toLowerCase(), entry.name);
  }
  const value = { revision: snapshot.revision, entries, aliases };
  cached = { db, value };
  return value;
}

export async function withDirectory(next) {
  return context.run(await readDirectory(), next);
}
