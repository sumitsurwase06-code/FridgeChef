import { Router } from 'express';
import { MealPlanEvent } from '../models/MealPlanEvent.js';
import { planHistory } from '../services/mealPlanHistory.js';
import { rateLimit } from 'express-rate-limit';
import { AppError } from '../utils/AppError.js';
import { ERROR_CODES } from '../constants/errorCodes.js';
import { applyPlan, previewPlan } from '../services/planGenerator.js';
import { z } from 'zod';
import { authenticate } from '../middleware/authenticate.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { mealTypes } from '../constants/mealTypes.js';
import { RECIPE_LIMITS } from '../constants/recipeConstants.js';
import { getMeal, listPlan, removeMeal, saveMeal } from '../services/mealPlanService.js';

const router = Router();
const handler = action => (req, res, next) => action(req, res).catch(next);
const id = z.string().regex(/^[a-f0-9]{24}$/i).toLowerCase();
const date = z.iso.date();
const params = z.strictObject({ id });
const query = z.strictObject({ start: date, days: z.enum(['1', '7']).default('7') });
const body = z.strictObject({
  date, meal: z.enum(mealTypes), recipeId: id,
  servings: z.number().int().min(1).max(RECIPE_LIMITS.servings),
});
const patch = body.partial().refine(value => Object.keys(value).length > 0);

router.use(authenticate);
router.use((_req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  next();
});
const original = body.extend({ id });
const preview = z.strictObject({
  original: original.optional(),
  exclude: z.array(id).max(112).default([]),
  useGoals: z.boolean().default(true),
  pantry: z.enum(['off', 'prefer', 'only']).default('off'),
  start: date, days: z.union([z.literal(1), z.literal(7)]),
  meals: z.array(body.shape.meal).min(1).max(4),
  servings: body.shape.servings.optional(), mode: z.enum(['ai', 'local']),
});
const limit = rateLimit({
  windowMs: 3600000, limit: 15, keyGenerator: req => req.user.id,
  skip: req => req.body.mode !== 'ai', standardHeaders: true, legacyHeaders: false,
});
router.post('/preview', validateRequest({ body: preview }), limit, handler(async (req, res) => {
  sendSuccess(res, await previewPlan(req.user.id, req.body));
}));
const replacement = preview.pick({ start: true, days: true, pantry: true }).extend({ original, recipeId: id });
router.post('/replace', validateRequest({ body: replacement }), handler(async (req, res) => {
  const { original, recipeId } = req.body;
  const check = await previewPlan(req.user.id, { ...req.body, mode: 'local', useGoals: false }, recipeId);
  if (!check.entries.length) {
    throw new AppError('Replacement no longer fits this plan. Preview another dish.', 409, ERROR_CODES.MEAL_PLAN_CONFLICT);
  }
  const entry = await saveMeal(req.user.id, { recipeId }, original.id, original);
  sendSuccess(res, { entry });
}));
const batch = z.strictObject({
  entries: z.array(body).min(1).max(28),
  pantryWindow: preview.pick({ start: true, days: true }).optional(),
}).refine(({ entries, pantryWindow }) => !pantryWindow || entries.every(entry => {
  const offset = (Date.parse(entry.date) - Date.parse(pantryWindow.start)) / 86400000;
  return offset >= 0 && offset < pantryWindow.days;
}));
router.post('/apply', validateRequest({ body: batch }), handler(async (req, res) => {
  sendSuccess(res, await applyPlan(req.user.id, req.body.entries, req.body.pantryWindow));
}));
router.get('/', validateRequest({ query }), handler(async (req, res) => {
  sendSuccess(res, await listPlan(req.user.id, req.query.start, Number(req.query.days)));
}));
router.post('/', validateRequest({ body }), handler(async (req, res) => {
  sendSuccess(res, { entry: await saveMeal(req.user.id, req.body) }, 201);
}));
const historyQuery = z.strictObject({
  date: date.optional(), page: z.coerce.number().int().min(1).max(100000).default(1),
});
router.get('/history', validateRequest({ query: historyQuery }), handler(async (req, res) => {
  sendSuccess(res, await planHistory(req.user.id, req.query));
}));
router.delete('/history', validateRequest({ query: z.strictObject({}) }), handler(async (req, res) => {
  await MealPlanEvent.deleteMany({ userId: req.user.id });
  res.status(204).end();
}));
router.get('/:id', validateRequest({ params }), handler(async (req, res) => {
  sendSuccess(res, { entry: await getMeal(req.user.id, req.params.id) });
}));
router.patch('/:id', validateRequest({ params, body: patch }), handler(async (req, res) => {
  sendSuccess(res, { entry: await saveMeal(req.user.id, req.body, req.params.id) });
}));
router.delete('/:id', validateRequest({ params }), handler(async (req, res) => {
  await removeMeal(req.user.id, req.params.id);
  res.status(204).end();
}));
export default router;
