import mongoose from 'mongoose';
import { PantryItem } from '../../models/PantryItem.js';
import { PANTRY_LIMITS } from '../../constants/pantryConstants.js';
import { ERROR_CODES } from '../../constants/errorCodes.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { AppError } from '../../utils/AppError.js';

// Calendar dates are stored at UTC midnight. Use the kitchen's local day for comparisons.
const calendar = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' });
export function expiryWindow(now = new Date()) {
  const today = new Date(calendar.format(now));
  const through = new Date(today);
  through.setUTCDate(today.getUTCDate() + PANTRY_LIMITS.EXPIRING_SOON_DAYS);
  return { today, through };
}

export function calculateExpiryStatus(date, { today, through }) {
  if (!date) return 'unknown';
  if (date < today) return 'expired';
  return date <= through ? 'expiring_soon' : 'fresh';
}

export function calculateStockStatus({ quantity, lowStockThreshold }) {
  if (quantity === 0) return 'out_of_stock';
  return lowStockThreshold != null && quantity <= lowStockThreshold ? 'low_stock' : 'in_stock';
}

function present(item, window = expiryWindow()) {
  return {
    ...item.toJSON(),
    version: item.__v,
    daysToExpiry: item.expiryDate ? Math.round((item.expiryDate - window.today) / 86400000) : null,
    expiryStatus: calculateExpiryStatus(item.expiryDate, window),
    stockStatus: calculateStockStatus(item),
  };
}

function requireItem(item) {
  if (!item) {
    throw new AppError('Pantry item not found.', HTTP_STATUS.NOT_FOUND, ERROR_CODES.PANTRY_ITEM_NOT_FOUND);
  }
  return item;
}

async function save(item) {
  try {
    await item.save();
    return present(item);
  } catch (err) {
    if (err instanceof mongoose.Error.ValidationError) {
      const details = Object.values(err.errors).map(e => ({ field: e.path, message: e.message }));
      throw new AppError('Invalid pantry item.', HTTP_STATUS.UNPROCESSABLE_ENTITY, ERROR_CODES.VALIDATION_ERROR, details);
    }
    if (err instanceof mongoose.Error.VersionError) {
      throw new AppError('Inventory changed. Refresh and retry.', HTTP_STATUS.CONFLICT, ERROR_CODES.PANTRY_ITEM_CONFLICT);
    }
    throw err;
  }
}

export function createPantryItem(userId, fields) {
  return save(new PantryItem({ ...fields, userId }));
}

function conflict() {
  return new AppError('This batch changed. Refresh and retry.', HTTP_STATUS.CONFLICT, ERROR_CODES.PANTRY_ITEM_CONFLICT);
}

async function findBatch(userId, itemId, version) {
  const item = requireItem(await PantryItem.findOne({ userId, _id: itemId, archivedAt: null }));
  if (version !== undefined && version !== item.__v) throw conflict();
  return item;
}

export async function getPantryItemById(userId, itemId) {
  return present(await findBatch(userId, itemId));
}

export async function updatePantryItem(userId, itemId, { version, ...fields }) {
  const item = await findBatch(userId, itemId, version);
  item.set(fields);
  return save(item);
}

export async function adjustStock(userId, itemId, { action, quantity, version, reason }) {
  const item = await findBatch(userId, itemId, version);
  const raw = item.quantity + (action === 'increase' ? quantity : -quantity);
  const next = Number(raw.toPrecision(15));
  if (raw < 0 || raw > PANTRY_LIMITS.MAX_QUANTITY || next === item.quantity) {
    throw new AppError('Choose an amount within the available stock limits.', 422, ERROR_CODES.VALIDATION_ERROR);
  }
  const update = { $set: { quantity: next }, $inc: { __v: 1 } };
  if (action === 'waste') {
    update.$push = { waste: { name: item.name, quantity, unit: item.unit, reason, recordedAt: new Date() } };
  }
  const updated = await PantryItem.findOneAndUpdate(
    { userId, _id: itemId, archivedAt: null, __v: version }, update,
    { returnDocument: 'after', runValidators: true }
  );
  if (!updated) throw conflict();
  return present(updated);
}

export async function deletePantryItem(userId, itemId) {
  const filter = { userId, _id: itemId, archivedAt: null };
  // Retain shopping batch IDs so a delayed transfer retry cannot restore deleted stock.
  const removed = await PantryItem.findOneAndDelete({ ...filter, source: { $ne: 'shopping' }, 'waste.0': { $exists: false } });
  if (!removed) {
    requireItem(await PantryItem.findOneAndUpdate(filter, {
      $set: { archivedAt: new Date(), notes: '', quantity: 0 }, $inc: { __v: 1 },
    }));
  }
}

export async function getWasteHistory(userId, { page, limit }) {
  const [result] = await PantryItem.aggregate([
    { $match: { userId: new mongoose.Types.ObjectId(userId), 'waste.0': { $exists: true } } },
    { $unwind: '$waste' },
    { $replaceWith: '$waste' },
    { $facet: {
      entries: [{ $sort: { recordedAt: -1, _id: -1 } }, { $skip: (page - 1) * limit }, { $limit: limit }],
      totals: [{ $group: { _id: '$unit', quantity: { $sum: '$quantity' }, count: { $sum: 1 } } }, { $sort: { _id: 1 } }],
    } },
  ]);
  const total = result.totals.reduce((sum, row) => sum + row.count, 0);
  return { ...result, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}

const sorts = {
  newest: { createdAt: -1, _id: -1 }, oldest: { createdAt: 1, _id: 1 },
  name: { normalizedName: 1, _id: 1 }, storage: { storageLocation: 1, normalizedName: 1, _id: 1 },
  quantity_asc: { quantity: 1, _id: 1 }, quantity_desc: { quantity: -1, _id: 1 },
};

export async function listPantryItems(userId, query, expiring = false) {
  const { page, limit, category, storageLocation, search } = query;
  const window = expiryWindow();
  const filter = { userId: new mongoose.Types.ObjectId(userId), archivedAt: null };
  if (category) filter.category = category;
  if (storageLocation) filter.storageLocation = storageLocation;
  if (search) {
    const pattern = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: pattern }, { normalizedName: pattern }];
  }
  const expiry = expiring ? 'expiring_soon' : query.expiry;
  if (expiry === 'expiring_soon') filter.expiryDate = { $gte: window.today, $lte: window.through };
  if (expiry === 'expired') filter.expiryDate = { $lt: window.today };
  if (expiry === 'fresh') filter.expiryDate = { $gt: window.through };
  if (expiry === 'unknown') filter.expiryDate = null;
  if (query.stock === 'out_of_stock') filter.quantity = 0;
  if (query.stock === 'low_stock' || query.stock === 'in_stock') {
    filter.quantity = { $gt: 0 };
    filter.$expr = { [query.stock === 'low_stock' ? '$lte' : '$gt']: ['$quantity', '$lowStockThreshold'] };
  }
  const offset = (page - 1) * limit;
  const byExpiry = expiring || query.sort === 'expiry';
  // Dated ranges can use the user/expiry/id index. Only mixed lists need nulls sorted last.
  const sort = byExpiry ? { expiryDate: 1, _id: 1 } : sorts[query.sort ?? 'newest'];
  const batches = byExpiry && !expiry ? PantryItem.aggregate([
    { $match: filter },
    { $project: { waste: 0, importKeys: 0 } },
    { $set: { undated: { $eq: ['$expiryDate', null] } } },
    { $sort: { undated: 1, expiryDate: 1, _id: 1 } },
    { $skip: offset }, { $limit: limit }, { $unset: 'undated' },
  ]).then(rows => rows.map(row => PantryItem.hydrate(row))) :
    PantryItem.find(filter).sort(sort).skip(offset).limit(limit);
  // The summary is account-wide even when the visible page is filtered.
  const countNeeded = !query.includeSummary || category || storageLocation || search || expiry || query.stock;
  const [items, count, summary] = await Promise.all([
    batches,
    countNeeded ? PantryItem.countDocuments(filter) : null,
    query.includeSummary ? getPantrySummary(userId, window) : null,
  ]);
  const total = count ?? summary.totalItems;
  return {
    ...(summary && { summary }),
    items: items.map(item => present(item, window)),
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

export function summaryStages({ today, through }) {
  const count = condition => ({ $sum: { $cond: [condition, 1, 0] } });
  return [
    { $group: {
      _id: null,
      totalItems: { $sum: 1 },
      expiringSoon: count({ $and: [
        { $gte: ['$expiryDate', today] }, { $lte: ['$expiryDate', through] },
      ] }),
      expired: count({ $and: [
        { $ne: ['$expiryDate', null] }, { $lt: ['$expiryDate', today] },
      ] }),
      lowStock: count({ $and: [
        { $gt: ['$quantity', 0] }, { $lte: ['$quantity', '$lowStockThreshold'] },
      ] }),
      outOfStock: count({ $eq: ['$quantity', 0] }),
    } },
    { $project: { _id: 0 } },
  ];
}

export const emptySummary = Object.freeze({ totalItems: 0, expiringSoon: 0, expired: 0, lowStock: 0, outOfStock: 0 });

export async function getPantrySummary(userId, window = expiryWindow()) {
  const [summary] = await PantryItem.aggregate([
    { $match: { userId: new mongoose.Types.ObjectId(userId), archivedAt: null } },
    ...summaryStages(window),
  ]);
  return summary ?? emptySummary;
}
