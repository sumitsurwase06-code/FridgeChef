import { createHash } from 'node:crypto';
import { CookingSession } from '../models/CookingSession.js';
import { PantryItem } from '../models/PantryItem.js';
import { AppError } from '../utils/AppError.js';
import { ERROR_CODES } from '../constants/errorCodes.js';
import { expiryWindow } from './pantry/pantryService.js';
import { clean, ingredientMeasure } from './recipe/ingredientMatcher.js';

function conflict() {
  return new AppError('Pantry or session changed. Review your usage again.', 409, ERROR_CODES.PANTRY_ITEM_CONFLICT);
}

function receipt(plan) {
  return { status: plan.done ? 'done' : 'pending', revision: plan.revision,
    batches: plan.batches.map(({ name, unit, location, before, after, applied }) =>
      ({ name, unit, location, before, after, applied })) };
}

async function preview(session) {
  const { today } = expiryWindow();
  const batches = await PantryItem.find({ userId: session.userId, archivedAt: null, quantity: { $gt: 0 },
    $or: [{ expiryDate: null }, { expiryDate: { $gte: today } }],
  }).select('name unit quantity storageLocation expiryDate createdAt __v').sort({ createdAt: 1, _id: 1 }).lean();
  const byKey = new Map();
  batches.sort((a, b) => (a.expiryDate?.getTime() ?? Infinity) - (b.expiryDate?.getTime() ?? Infinity));
  for (const batch of batches) {
    const { key, factor } = ingredientMeasure(batch);
    if (!byKey.has(key)) byKey.set(key, []);
    byKey.get(key).push({ batch, factor, remaining: batch.quantity });
  }
  const rows = [...session.ingredients].sort((a, b) => Number(a.optional) - Number(b.optional)).map(row => {
    const { key, factor } = ingredientMeasure(row);
    const required = Number((row.quantity * session.servings / session.baseServings).toPrecision(12));
    let need = required * factor;
    const allocations = [];
    for (const slot of byKey.get(key) ?? []) {
      if (need <= required * factor * 1e-12) break;
      const { batch } = slot;
      const amount = Math.min(slot.remaining, need / slot.factor);
      if (!amount) continue;
      slot.remaining = clean(slot.remaining - amount);
      need = clean(need - amount * slot.factor);
      allocations.push({ _id: String(batch._id), name: batch.name, version: batch.__v,
        location: batch.storageLocation, expiry: batch.expiryDate?.toISOString().slice(0, 10),
        unit: batch.unit, before: batch.quantity, amount: clean(amount) });
    }
    const missing = need <= required * factor * 1e-12 ? 0 : clean(need / factor);
    return { name: row.name, unit: row.unit, optional: row.optional, required, missing, allocations };
  });
  const revision = createHash('sha256').update(JSON.stringify([session.id, rows])).digest('hex');
  return { status: 'preview', rows, revision };
}

async function apply(session) {
  const { userId, consumption } = session;
  const { today } = expiryWindow();
  for (const batch of consumption.batches) {
    const key = 'cooking:' + session.id + ':' + batch._id;
    const filter = { _id: batch._id, userId };
    const result = await PantryItem.updateOne({
      ...filter, archivedAt: null, __v: batch.version, quantity: batch.before, importKeys: { $ne: key },
      $or: [{ expiryDate: null }, { expiryDate: { $gte: today } }],
    }, { $set: { quantity: batch.after }, $inc: { __v: 1 }, $addToSet: { importKeys: key } }, { runValidators: true });
    batch.applied = !!result.modifiedCount || !!await PantryItem.exists({ ...filter, importKeys: key });
  }
  consumption.done = true;
  const saved = await CookingSession.findOneAndUpdate({ userId, _id: session._id, 'consumption.done': false },
    { $set: { consumption } }, { returnDocument: 'after' });
  return receipt((saved ?? await CookingSession.findOne({ userId, _id: session._id })).consumption);
}

export async function cookingConsumption(userId, id, confirmation) {
  const session = await CookingSession.findOne({ userId, _id: id });
  if (!session) throw new AppError('Cooking session not found.', 404, ERROR_CODES.NOT_FOUND);
  if ((session.ai && !session.ingredients.length) || session.status !== 'completed') throw conflict();
  if (session.consumption) {
    if (!confirmation || session.consumption.done) return receipt(session.consumption);
    if (confirmation.revision !== session.consumption.revision) throw conflict();
    return apply(session);
  }
  const plan = await preview(session);
  if (!confirmation) return plan;
  if (confirmation.revision !== plan.revision || !confirmation.indices?.length) throw conflict();
  const selected = new Map();
  for (const index of confirmation.indices) {
    const row = plan.rows[index];
    if (!row?.allocations.length) throw new AppError('Invalid selection.', 400, ERROR_CODES.VALIDATION_ERROR);
    for (const batch of row.allocations) {
      const entry = selected.get(batch._id) ?? { ...batch, after: batch.before };
      entry.after = Math.max(0, clean(entry.after - batch.amount));
      selected.set(batch._id, entry);
    }
  }
  // Claim one immutable selection. Each batch write records its own retry key.
  const claimed = await CookingSession.findOneAndUpdate({ userId, _id: id, consumption: { $exists: false } },
    { $set: { consumption: { revision: plan.revision, batches: [...selected.values()], done: false } } },
    { returnDocument: 'after' });
  if (!claimed) throw conflict();
  return apply(claimed);
}
