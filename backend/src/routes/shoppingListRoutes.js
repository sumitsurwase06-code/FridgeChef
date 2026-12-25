import { chefSource, measures } from '../services/ai/chefMeasures.js';
import { Router } from 'express';
import { z } from 'zod';
import { INGREDIENT_CATEGORIES, INGREDIENT_UNITS } from '../constants/ingredientCategories.js';
import { PANTRY_LIMITS as limits, PANTRY_STORAGE_LOCATIONS } from '../constants/pantryConstants.js';
import { MAX_ITEMS } from '../models/ShoppingList.js';
import { RECIPE_LIMITS } from '../constants/recipeConstants.js';
import { authenticate } from '../middleware/authenticate.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { sendSuccess } from '../utils/apiResponse.js';
import * as service from '../services/shoppingListService.js';

const router = Router();
const id = z.string().regex(/^[a-f0-9]{24}$/i);
const params = z.strictObject({ listId: id });
const itemParams = params.extend({ itemId: id });
const name = z.string().trim().min(1).max(limits.MAX_NAME_LENGTH);
const item = z.strictObject({
  name, quantity: z.number().positive().max(limits.MAX_QUANTITY), unit: z.enum(INGREDIENT_UNITS),
  category: z.enum(INGREDIENT_CATEGORIES).optional(),
  notes: z.string().trim().max(limits.MAX_NOTES_LENGTH).optional(),
  purchased: z.boolean().optional(),
});
const create = z.strictObject({ name, items: z.array(item).max(MAX_ITEMS).optional() });
const recipeImport = z.strictObject({
  recipeId: id, version: z.number().int().nonnegative(),
  servings: z.number().int().min(1).max(RECIPE_LIMITS.servings),
  indices: z.array(z.number().int().min(0).lt(RECIPE_LIMITS.ingredients))
    .min(1).max(RECIPE_LIMITS.ingredients).refine(values => new Set(values).size === values.length),
});
const pantryRevision = z.string().regex(/^[a-f0-9]{64}$/).optional();
const chefImport = z.strictObject({ chefSource, measures, indices: recipeImport.shape.indices });
const destination = z.union([chefImport.extend({ name, pantryRevision }), chefImport.extend({ listId: id, pantryRevision }),
  recipeImport.extend({ name, pantryRevision }), recipeImport.extend({ listId: id, pantryRevision })]);
const range = z.strictObject({ start: z.iso.date(), days: z.union([z.literal(1), z.literal(7)]) });
const planImport = range.extend({
  revision: z.string().regex(/^[a-f0-9]{64}$/),
  indices: z.array(z.number().int().nonnegative()).min(1).max(MAX_ITEMS)
    .refine(values => new Set(values).size === values.length),
});
const planDestination = z.union([planImport.extend({ name, pantryRevision }), planImport.extend({ listId: id, pantryRevision })]);
const patch = item.partial().refine(fields => Object.keys(fields).length > 0);
const query = z.strictObject({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  limit: z.coerce.number().int().min(1).max(limits.MAX_LIMIT).default(limits.DEFAULT_LIMIT),
});
const handler = action => (req, res, next) => action(req, res).catch(next);

router.use(authenticate);
router.use((_req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  next();
});
router.get('/', validateRequest({ query }), handler(async (req, res) => {
  sendSuccess(res, await service.listShoppingLists(req.user.id, req.query));
}));
router.post('/', validateRequest({ body: create }), handler(async (req, res) => {
  sendSuccess(res, { list: await service.createList(req.user.id, req.body) }, 201);
}));
const previewOptions = { subtract: z.boolean().optional(), listId: id.optional() };
const previewBody = z.union([chefImport.extend(previewOptions), recipeImport.extend(previewOptions), planImport.extend(previewOptions)]);
router.post('/pantry-preview', validateRequest({ body: previewBody }), handler(async (req, res) => {
  sendSuccess(res, await service.previewShortfalls(req.user.id, req.body));
}));
router.post('/from-recipe', validateRequest({ body: destination }), handler(async (req, res) => {
  const list = await service.importSelection(req.user.id, req.body);
  sendSuccess(res, { list }, req.body.listId ? 200 : 201);
}));
router.get('/from-plan/preview', validateRequest({ query: range.extend({ days: z.enum(['1', '7']) }) }), handler(async (req, res) => {
  sendSuccess(res, await service.previewPlanShopping(req.user.id, req.query.start, Number(req.query.days)));
}));
router.post('/from-plan', validateRequest({ body: planDestination }), handler(async (req, res) => {
  const list = await service.importSelection(req.user.id, req.body);
  sendSuccess(res, { list }, req.body.listId ? 200 : 201);
}));
router.get('/:listId', validateRequest({ params }), handler(async (req, res) => {
  sendSuccess(res, { list: await service.getList(req.user.id, req.params.listId) });
}));
router.patch('/:listId', validateRequest({ params, body: z.strictObject({ name }) }), handler(async (req, res) => {
  sendSuccess(res, { list: await service.renameList(req.user.id, req.params.listId, req.body.name) });
}));
router.delete('/:listId', validateRequest({ params }), handler(async (req, res) => {
  await service.deleteList(req.user.id, req.params.listId);
  res.status(204).end();
}));
const transfer = z.strictObject({
  revision: z.number().int().nonnegative(),
  itemIds: z.array(id.toLowerCase()).min(1).max(MAX_ITEMS).refine(ids => new Set(ids).size === ids.length),
  storageLocation: z.enum(PANTRY_STORAGE_LOCATIONS),
});
router.post('/:listId/transfer', validateRequest({ params, body: transfer }), handler(async (req, res) => {
  sendSuccess(res, { list: await service.transferPurchases(req.user.id, req.params.listId, req.body) });
}));
router.post('/:listId/items', validateRequest({ params, body: item }), handler(async (req, res) => {
  sendSuccess(res, { list: await service.addItem(req.user.id, req.params.listId, req.body) }, 201);
}));
router.patch('/:listId/items/:itemId', validateRequest({ params: itemParams, body: patch }), handler(async (req, res) => {
  sendSuccess(res, { list: await service.editItem(req.user.id, req.params.listId, req.params.itemId, req.body) });
}));
router.delete('/:listId/items/purchased', validateRequest({ params }), handler(async (req, res) => {
  sendSuccess(res, { list: await service.clearPurchased(req.user.id, req.params.listId) });
}));
router.delete('/:listId/items/:itemId', validateRequest({ params: itemParams }), handler(async (req, res) => {
  sendSuccess(res, { list: await service.removeItem(req.user.id, req.params.listId, req.params.itemId) });
}));
export default router;
