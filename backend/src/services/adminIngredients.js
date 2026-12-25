import { z } from 'zod';
import { INGREDIENT_CATEGORIES as categories, INGREDIENT_UNITS as units } from '../constants/ingredientCategories.js';
import { ingredients } from '../data/recipes/ingredients.js';
import { INGREDIENT_ALIASES } from './scan/ingredientNormalizationService.js';
import { rules } from './recipe/substitutions.js';
import { Directory, directory } from './ingredientDirectory.js';
import { AppError } from '../utils/AppError.js';

const name = z.string().trim().min(1).max(80).regex(/^[\p{L}\p{N}][\p{L}\p{M}\p{N} '().-]*$/u)
  .transform(value => value.replace(/ +/g, ' '));
export const change = z.strictObject({
  revision: z.number().int().nonnegative(), create: z.boolean(), name,
  category: z.enum(categories), unit: z.enum(units).nullable(),
  aliases: z.array(name).max(30), disabled: z.array(name).max(20),
});

// Only reference data is shared. Old snapshots can be collected after their last request.
const catalogs = new WeakMap();
export function catalog() {
  const snapshot = directory();
  if (catalogs.has(snapshot)) return catalogs.get(snapshot);
  const { revision, entries } = snapshot;
  const names = new Set([...ingredients.keys(), ...INGREDIENT_ALIASES.values(), ...entries.keys()]);
  const items = Array.from(names, name => ({
    name, category: ingredients.get(name)?.category ?? 'other', unit: null, aliases: [], disabled: [],
    ...entries.get(name),
    fixed: [...INGREDIENT_ALIASES].filter(([key, target]) => target === name && key !== name.toLowerCase()).map(([key]) => key),
    swaps: rules.flatMap(([group]) => group.includes(name) ? group.filter(other => other !== name) : []),
  })).sort((a, b) => a.name.localeCompare(b.name));
  const result = { revision, items, categories, units };
  catalogs.set(snapshot, result);
  return result;
}

function conflict(message) {
  throw new AppError(message, 409, 'INGREDIENT_CONFLICT');
}

export async function saveIngredient({ revision, create, ...entry }) {
  const stale = 'The directory changed. Reload before saving.';
  const current = catalog();
  if (revision !== current.revision) conflict(stale);
  const existing = current.items.find(item => item.name === entry.name);
  if (!create && !existing) conflict('Select an existing ingredient.');
  if (entry.disabled.some(value => !existing?.swaps.includes(value))) conflict('Unknown substitution.');
  const claimed = new Map();
  for (const item of current.items) {
    const editable = !create && item === existing;
    for (const key of [item.name, ...item.fixed, ...(editable ? [] : item.aliases)]) {
      claimed.set(key.toLowerCase(), item.name);
    }
  }
  for (const value of [...(create ? [entry.name] : []), ...entry.aliases]) {
    const key = value.toLowerCase();
    if (claimed.has(key)) conflict(value + ' already belongs to ' + claimed.get(key) + '.');
    claimed.set(key, entry.name);
  }
  const entries = new Map(directory().entries);
  entries.set(entry.name, entry);
  if (entries.size > 1000) conflict('Directory limit reached.');
  try {
    const result = await Directory.updateOne({ _id: 'catalog', revision },
      { $set: { entries: [...entries.values()] }, $inc: { revision: 1 } }, { upsert: revision === 0 });
    if (!result.modifiedCount && !result.upsertedCount) conflict(stale);
  } catch (error) {
    if (error.code === 11000) conflict(stale);
    throw error;
  }
}
