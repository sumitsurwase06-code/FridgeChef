import { IngredientScan } from '../../models/IngredientScan.js';
import { PantryItem } from '../../models/PantryItem.js';
import { PANTRY_LIMITS } from '../../constants/pantryConstants.js';
import { ERROR_CODES } from '../../constants/errorCodes.js';
import { AppError } from '../../utils/AppError.js';

const conflict = message => new AppError(message, 409, ERROR_CODES.SCAN_IMPORT_CONFLICT);
const groups = [{ g: 1, kg: 1000 }, { ml: 1, l: 1000 }];

function factors(unit) {
  return groups.find(group => Object.hasOwn(group, unit)) ?? { [unit]: 1 };
}

export function mergedQuantity(batch, ingredient, row) {
  const units = factors(batch.unit);
  if (batch.normalizedName !== ingredient.normalizedName ||
      batch.category !== ingredient.category || !Object.hasOwn(units, row.unit) ||
      batch.storageLocation !== row.storageLocation ||
      (batch.expiryDate?.toISOString().slice(0, 10) ?? null) !== (row.expiryDate ?? null)) {
    throw conflict('This batch no longer matches. Review the storage, expiry and unit.');
  }
  const total = batch.quantity + row.quantity * units[row.unit] / units[batch.unit];
  if (total > PANTRY_LIMITS.MAX_QUANTITY || total <= batch.quantity) {
    throw conflict('This quantity cannot be merged. Choose a separate batch.');
  }
  const rounded = Number(total.toPrecision(15));
  return rounded > batch.quantity ? rounded : total;
}

async function confirmedScan(userId, scanId) {
  const scan = await IngredientScan.findOne({ userId, _id: scanId });
  if (!scan) throw new AppError('Scan not found.', 404, ERROR_CODES.SCAN_NOT_FOUND);
  if (scan.status !== 'confirmed') throw conflict('Confirm the ingredients before importing.');
  return scan;
}

export async function previewImport(userId, scanId) {
  const scan = await confirmedScan(userId, scanId);
  const names = scan.confirmedIngredients.map(item => item.normalizedName);
  const matches = await PantryItem.find({ userId, archivedAt: null, normalizedName: { $in: names } })
    .select('userId name normalizedName category quantity unit storageLocation expiryDate purchaseDate')
    .sort({ createdAt: -1 });
  return {
    importedIndexes: scan.importedIndexes,
    matches: matches.map(item => ({ ...item.toJSON(), compatibleUnits: Object.keys(factors(item.unit)) })),
  };
}

// Standalone MongoDB has no multi-document transactions. Write a unique receipt
// with each quantity change so retries can recover even before scan progress is saved.
async function planImport(userId, scan, items) {
  const rows = items.filter(row => !scan.importedIndexes.includes(row.index));
  if (rows.some(row => !scan.confirmedIngredients[row.index])) {
    throw new AppError('Unknown ingredient in this scan.', 422, ERROR_CODES.VALIDATION_ERROR);
  }
  const keyFor = row => String(scan._id) + ':' + row.index;
  const targets = rows.map(row => row.mergeInto).filter(Boolean);
  const batches = await PantryItem.find({ userId, archivedAt: null, $or: [
    { _id: { $in: targets } }, { importKeys: { $in: rows.map(keyFor) } },
  ] }).select('+importKeys');
  return rows.map(row => {
    const key = keyFor(row);
    if (batches.some(batch => batch.importKeys?.includes(key))) return { row, action: 'recovered' };
    const ingredient = scan.confirmedIngredients[row.index];
    if (row.mergeInto) {
      const batch = batches.find(item => item._id.equals(row.mergeInto));
      if (!batch) throw conflict('The selected batch is unavailable. Review your import.');
      const quantity = mergedQuantity(batch, ingredient, row);
      return { row, key, action: 'merged', batch, quantity };
    }
    return { row, key, action: 'created', ingredient };
  });
}

async function applyRow(userId, scan, step) {
  const { action, ingredient, batch, quantity, key, row } = step;
  if (action === 'merged') {
    const result = await PantryItem.updateOne(
      { _id: batch._id, userId, archivedAt: null, __v: batch.__v, importKeys: { $ne: key } },
      { $set: { quantity }, $inc: { __v: 1 }, $addToSet: { importKeys: key } },
      { runValidators: true }
    );
    if (!result.modifiedCount) throw conflict('Inventory changed. Review the remaining ingredients.');
  } else if (action === 'created') {
    await PantryItem.create({
      userId, source: 'scan', scanId: scan._id, importKeys: [key],
      name: ingredient.name, category: ingredient.category,
      quantity: row.quantity, unit: row.unit, storageLocation: row.storageLocation,
      expiryDate: row.expiryDate ?? null,
    });
  }
  await IngredientScan.updateOne({ _id: scan._id, userId }, { $addToSet: { importedIndexes: row.index } });
}

export async function importScan(userId, { scanId, items }) {
  const now = new Date();
  const importLockUntil = new Date(now.getTime() + 60000);
  const scan = await IngredientScan.findOneAndUpdate({
    _id: scanId, userId, status: 'confirmed',
    $or: [{ importLockUntil: null }, { importLockUntil: { $lte: now } }],
  }, { $set: { importLockUntil } }, { returnDocument: 'after' });
  if (!scan) {
    await confirmedScan(userId, scanId);
    throw conflict('An import is already running. Try again shortly.');
  }
  try {
    const steps = await planImport(userId, scan, items);
    const counts = { created: 0, merged: 0, recovered: 0, skipped: items.length - steps.length };
    for (const step of steps) {
      await applyRow(userId, scan, step);
      counts[step.action]++;
    }
    return { ...counts, importedIndexes: [...scan.importedIndexes, ...steps.map(step => step.row.index)] };
  } catch (error) {
    if (error.code === 11000) throw conflict('This ingredient was already imported. Refresh and retry.');
    throw error;
  } finally {
    await IngredientScan.updateOne({ _id: scan._id, userId, importLockUntil }, { $unset: { importLockUntil: 1 } });
  }
}
