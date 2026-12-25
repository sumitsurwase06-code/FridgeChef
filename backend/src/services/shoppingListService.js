import { loadChefRecipe, measuredRows } from './ai/chefMeasures.js';
import { ingredients } from '../data/recipes/ingredients.js';
import { normalizeIngredientName } from './scan/ingredientNormalizationService.js';
import { loadInventory } from './recipe/matchingService.js';
import { clean, ingredientMeasure, shoppingShortfalls } from './recipe/ingredientMatcher.js';
import { createHash } from 'node:crypto';
import { planRows, preferences } from './mealPlanService.js';
import { restrictionCheck } from './recipe/restrictions.js';
import { PantryItem } from '../models/PantryItem.js';
import { ShoppingList, MAX_ITEMS } from '../models/ShoppingList.js';
import { Recipe } from '../models/Recipe.js';
import { PANTRY_LIMITS } from '../constants/pantryConstants.js';
import { AppError } from '../utils/AppError.js';
import { ERROR_CODES } from '../constants/errorCodes.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';

function missing() {
  throw new AppError('Shopping list or item not found.', HTTP_STATUS.NOT_FOUND, ERROR_CODES.NOT_FOUND);
}

function present(row, detail = true) {
  if (!row) missing();
  const { _id, name, createdAt, updatedAt, items } = row;
  const purchased = items.filter(item => item.purchased).length;
  const list = { id: String(_id), name, createdAt, updatedAt,
    total: items.length, purchased, remaining: items.length - purchased };
  if (detail) {
    list.revision = row.itemsRevision ?? 0;
    list.items = items.map(({ _id, ...fields }) => ({ id: String(_id), ...fields }));
  }
  return list;
}

export async function listShoppingLists(userId, { page, limit }) {
  const [rows, total] = await Promise.all([
    ShoppingList.find({ userId }).select('name createdAt updatedAt items.purchased')
      .sort({ updatedAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    ShoppingList.countDocuments({ userId }),
  ]);
  return { lists: rows.map(row => present(row, false)), pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}

function categorize(row) {
  if (row.category) return row;
  const { normalizedName } = normalizeIngredientName(row.name);
  return { ...row, category: ingredients.get(normalizedName)?.category ?? 'other' };
}

// Only consolidate groups touched by this addition. Leave purchase history intact.
function consolidate(existing, additions) {
  const keys = new Set(additions.filter(row => !row.purchased).map(row => ingredientMeasure(row).key));
  const items = [];
  const groups = new Map();
  const totals = [];
  for (const row of [...existing, ...additions.map(categorize)]) {
    const { key, factor } = ingredientMeasure(row);
    if (row.purchased || !keys.has(key)) {
      items.push(row);
      continue;
    }
    const group = groups.get(key);
    if (group) {
      const amount = group.amount + row.quantity * factor;
      const quantity = clean(amount / group.factor);
      const notes = [...new Set([group.item.notes, row.notes].filter(Boolean).flatMap(note => note.split('\n')))].join('\n');
      if (quantity <= PANTRY_LIMITS.MAX_QUANTITY && notes.length <= PANTRY_LIMITS.MAX_NOTES_LENGTH) {
        group.amount = amount;
        group.item.quantity = quantity;
        group.item.notes = notes;
        if (!group.item.category || group.item.category === 'other') group.item.category = row.category ?? 'other';
        continue;
      }
    }
    // Keep a separate row if merging would truncate notes or exceed the quantity limit.
    const item = { ...row };
    items.push(item);
    totals.push(item);
    groups.set(key, { item, amount: row.quantity * factor, factor });
  }
  return { items, totals };
}

export async function createList(userId, { name, items = [] }) {
  const row = await ShoppingList.create({ userId, name, items: consolidate([], items).items });
  return present(row.toObject());
}

export async function getList(userId, listId) {
  return present(await ShoppingList.findOne({ userId, _id: listId }).lean());
}

export async function deleteList(userId, listId) {
  const result = await ShoppingList.deleteOne({ userId, _id: listId });
  if (!result.deletedCount) missing();
}

// Keep ownership and item conditions in the same atomic write.
async function update(userId, listId, changes, conditions = {}) {
  return ShoppingList.findOneAndUpdate({ userId, _id: listId, ...conditions }, { ...changes, $inc: { itemsRevision: 1 } },
    { runValidators: true, returnDocument: 'after' }).lean();
}

export async function renameList(userId, listId, name) {
  return present(await update(userId, listId, { $set: { name } }));
}

export async function addItem(userId, listId, item) {
  return appendItems(userId, listId, [item]);
}

async function appendItems(userId, listId, items) {
  // Retry against fresh quantities if a concurrent edit wins the conditional write.
  for (let attempt = 0; attempt < 5; attempt++) {
    const list = await ShoppingList.findOne({ userId, _id: listId }).lean();
    if (!list) missing();
    const merged = consolidate(list.items, items);
    if (merged.items.length > MAX_ITEMS) {
      throw new AppError('Shopping list is full.', HTTP_STATUS.CONFLICT, ERROR_CODES.SHOPPING_LIST_FULL);
    }
    const row = await update(userId, listId, { $set: { items: merged.items } },
      { itemsRevision: list.itemsRevision ?? { $exists: false } });
    if (row) return present(row);
  }
  throw new AppError('List changed. Refresh and try again.', HTTP_STATUS.CONFLICT, ERROR_CODES.SHOPPING_LIST_CONFLICT);
}

async function recipeSelection({ recipeId, version, servings, indices }) {
  const recipe = await Recipe.findOne({ _id: recipeId, status: 'published' })
    .select('ingredients servings __v').lean();
  if (!recipe) throw new AppError('Recipe unavailable.', HTTP_STATUS.NOT_FOUND, ERROR_CODES.RECIPE_NOT_FOUND);
  if (recipe.__v !== version) {
    throw new AppError('Recipe changed. Reopen it and review the ingredients.', HTTP_STATUS.CONFLICT, ERROR_CODES.RECIPE_CONFLICT);
  }
  return scaledItems(recipe, servings, indices);
}

function scaledItems(recipe, servings, indices) {
  return indices.map(index => {
    const row = recipe.ingredients[index];
    if (!row) throw new AppError('Invalid ingredient selection.', HTTP_STATUS.BAD_REQUEST, ERROR_CODES.VALIDATION_ERROR);
    const quantity = Number((row.quantity * servings / recipe.servings).toPrecision(12));
    if (quantity <= 0 || quantity > PANTRY_LIMITS.MAX_QUANTITY) {
      throw new AppError('Scaled quantity out of range. Adjust the servings.', HTTP_STATUS.BAD_REQUEST, ERROR_CODES.VALIDATION_ERROR);
    }
    return { name: row.name, quantity, category: row.category, unit: row.unit, notes: row.notes ?? '', optional: !!row.optional };
  });
}

export async function previewPlanShopping(userId, start, days) {
  const [{ rows, end }, profile] = await Promise.all([planRows(userId, start, days), preferences(userId)]);
  const recipes = await Recipe.find({ _id: { $in: rows.map(row => row.recipeId) }, status: 'published' })
    .select('title ingredients servings allergens diet').lean();
  const byId = new Map(recipes.map(recipe => [String(recipe._id), recipe]));
  const check = restrictionCheck(profile);
  let skipped = 0;
  const ingredients = rows.flatMap(row => {
    const recipe = byId.get(String(row.recipeId));
    if (!recipe || check(recipe).status === 'conflict') {
      skipped++;
      return [];
    }
    const items = scaledItems(recipe, row.servings, recipe.ingredients.map((_, i) => i));
    return items.map(item => ({
      ...item, mealId: String(row._id),
      source: [row.date, row.meal, recipe.title, row.servings === 1 ? '1 serving' : row.servings + ' servings'].join(' · '),
    }));
  });
  const revision = createHash('sha256').update(JSON.stringify([start, end, ingredients])).digest('hex');
  return { ingredients, revision, skipped, maxItems: MAX_ITEMS, end };
}

async function selection(userId, body) {
  if (body.chefSource) {
    const recipe = await loadChefRecipe(userId, body.chefSource);
    const ingredients = measuredRows(recipe, body.measures);
    return scaledItems({ ingredients, servings: 1 }, 1, body.indices);
  }
  if (body.recipeId) return recipeSelection(body);
  const { start, days, revision, indices } = body;
  const preview = await previewPlanShopping(userId, start, days);
  if (revision !== preview.revision) {
    throw new AppError('Your plan changed. Refresh the preview before adding items.', HTTP_STATUS.CONFLICT, ERROR_CODES.RECIPE_CONFLICT);
  }
  return indices.map(index => {
    const row = preview.ingredients[index];
    if (!row) throw new AppError('Invalid ingredient selection.', HTTP_STATUS.BAD_REQUEST, ERROR_CODES.VALIDATION_ERROR);
    return row;
  });
}

async function calculateShortfalls(userId, rows) {
  const quantities = shoppingShortfalls(rows, await loadInventory(userId));
  const pantryRevision = createHash('sha256').update(JSON.stringify([rows, quantities])).digest('hex');
  return { quantities, pantryRevision };
}

export async function previewShortfalls(userId, body) {
  const rows = await selection(userId, body);
  const preview = body.subtract === false ? { quantities: rows.map(row => row.quantity) }
    : await calculateShortfalls(userId, rows);
  const list = body.listId ? await ShoppingList.findOne({ userId, _id: body.listId }).lean() : null;
  if (body.listId && !list) missing();
  const additions = rows.map((row, i) => ({ ...row, quantity: preview.quantities[i] })).filter(row => row.quantity > 0);
  const { totals } = consolidate(list?.items ?? [], additions);
  return { ...preview, totals: totals.map(({ name, quantity, unit }) => ({ name, quantity, unit })) };
}

export async function importSelection(userId, body) {
  const { listId, name, pantryRevision } = body;
  const rows = await selection(userId, body);
  const preview = pantryRevision ? await calculateShortfalls(userId, rows) : null;
  if (preview && preview.pantryRevision !== pantryRevision) {
    throw new AppError('Pantry stock changed. Check the updated quantities before saving.', HTTP_STATUS.CONFLICT, ERROR_CODES.PANTRY_ITEM_CONFLICT);
  }
  const items = rows.map(({ name, quantity, category, unit, notes }, i) => ({
    name, quantity: preview ? preview.quantities[i] : quantity, category, unit, notes,
  })).filter(item => item.quantity > 0);
  if (!items.length) {
    throw new AppError('Your pantry covers all selected ingredients.', HTTP_STATUS.BAD_REQUEST, ERROR_CODES.VALIDATION_ERROR);
  }
  return listId ? appendItems(userId, listId, items) : createList(userId, { name, items });
}

export async function transferPurchases(userId, listId, { revision, itemIds, storageLocation }) {
  const list = await ShoppingList.findOne({ userId, _id: listId }).lean();
  if (!list) missing();
  const selected = new Set(itemIds);
  const rows = list.items.filter(row => selected.has(String(row._id)));
  const conflict = () => new AppError('Purchases changed. Reload and review the list.',
    HTTP_STATUS.CONFLICT, ERROR_CODES.SHOPPING_LIST_CONFLICT);
  if (rows.length !== selected.size || rows.some(row => !row.purchased)) throw conflict();
  if (rows.every(row => row.transferred)) return present(list);
  if ((list.itemsRevision ?? 0) !== revision || rows.some(row => row.transferred)) throw conflict();

  // Freeze the reviewed rows before writing stock. Interrupted transfers retain their original location.
  for (const row of rows) row.transferLocation ??= storageLocation;
  const claimed = await update(userId, listId, { $set: { items: list.items } },
    { itemsRevision: list.itemsRevision ?? { $exists: false } });
  if (!claimed) throw conflict();

  // Each server-generated shopping row ID identifies exactly one pantry batch, even after a partial retry.
  await PantryItem.bulkWrite(rows.map(row => ({
    updateOne: {
      filter: { _id: row._id, userId, source: 'shopping' },
      update: { $setOnInsert: {
        userId, source: 'shopping', name: row.name, normalizedName: normalizeIngredientName(row.name).normalizedName,
        category: row.category, quantity: row.quantity, unit: row.unit, notes: row.notes,
        storageLocation: row.transferLocation, createdAt: new Date(), updatedAt: new Date(), __v: 0,
      } },
      timestamps: false, upsert: true,
    },
  })));
  const saved = await ShoppingList.findOneAndUpdate({ userId, _id: listId },
    { $set: { 'items.$[row].transferred': true }, $inc: { itemsRevision: 1 } },
    { arrayFilters: [{ 'row._id': { $in: itemIds } }], returnDocument: 'after' }).lean();
  return present(saved);
}

export async function editItem(userId, listId, itemId, fields) {
  const changes = Object.fromEntries(Object.entries(fields).map(([key, value]) => ['items.$.' + key, value]));
  return present(await update(userId, listId, { $set: changes },
    { items: { $elemMatch: { _id: itemId, transferLocation: { $exists: false } } } }));
}

export async function removeItem(userId, listId, itemId) {
  return present(await update(userId, listId, { $pull: { items: { _id: itemId } } }, { 'items._id': itemId }));
}

export async function clearPurchased(userId, listId) {
  return present(await update(userId, listId, { $pull: { items: { purchased: true } } }));
}
