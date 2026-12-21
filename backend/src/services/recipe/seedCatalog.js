import { Recipe } from '../../models/Recipe.js';
import { buildCatalog } from '../../data/recipes/catalog.js';

export async function validateCatalog() {
  const docs = buildCatalog().map(fields => new Recipe({
    ...fields, source: 'catalog', catalogKey: fields.slug,
  }));
  await Promise.all(docs.map(doc => doc.validate()));
  return docs;
}

export async function seedCatalog() {
  const docs = await validateCatalog();
  await Recipe.init();
  const keys = docs.map(doc => doc.slug);
  // Check the immutable key as well as the current URL so renamed drafts stay untouched.
  const existing = await Recipe.find({
    $or: [{ catalogKey: { $in: keys } }, { slug: { $in: keys } }],
  }).select('slug catalogKey').lean();
  const occupied = new Set(existing.flatMap(row => [row.catalogKey, row.slug]));
  const pending = docs.filter(doc => !occupied.has(doc.slug));
  // Insert only. A conflicting concurrent write fails the unique index and can be retried.
  if (pending.length) await Recipe.insertMany(pending);
  return { total: docs.length, inserted: pending.length, skipped: docs.length - pending.length };
}
