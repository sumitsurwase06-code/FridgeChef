import { measures } from '../services/ai/chefMeasures.js';
import { CookingSession } from '../models/CookingSession.js';
import { cookingConsumption } from '../services/cookingConsumption.js';
import { Router } from 'express';
import { z } from 'zod';
import { mealTypes } from '../constants/mealTypes.js';
import { RECIPE_LIMITS } from '../constants/recipeConstants.js';
import { authenticate } from '../middleware/authenticate.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { advanceSession, readSession, startSession, sessionSubstitutions, cookingNutrition } from '../services/cookingSessionService.js';

const router = Router();
const id = z.string().regex(/^[a-f0-9]{24}$/i);
const params = z.strictObject({ id });
const aiServings = z.number().int().min(1).max(20).optional();
const start = z.union([
  z.strictObject({ recipeId: id, servings: z.number().int().min(1).max(RECIPE_LIMITS.servings).optional() }),
  z.strictObject({ savedRecipeId: id, servings: aiServings, measures: measures.optional() }),
  z.strictObject({ chatId: id, servings: aiServings, measures: measures.optional(), index: z.number().int().min(0).max(99) }),
]).refine(body => body.recipeId || !body.servings || !!body.measures);
const version = z.number().int().nonnegative();
const transition = z.union([z.strictObject({
  action: z.enum(['next', 'previous', 'pause', 'resume', 'complete', 'cancel']),
  version,
}), z.strictObject({
  action: z.literal('timer-start'), version, label: z.string().trim().min(1).max(48),
  seconds: z.number().int().min(1).max(86400),
}), z.strictObject({
  action: z.enum(['timer-pause', 'timer-resume', 'timer-restart', 'timer-remove']), version, timerId: id,
})]);
const handler = (operation, status = 200) => (req, res, next) => {
  operation(req).then(session => sendSuccess(res, { session }, status)).catch(next);
};

router.use(authenticate);
router.use((_req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  next();
});
router.post('/', validateRequest({ body: start }), handler(req => startSession(req.user.id, req.body), 201));
router.get('/chef-history', validateRequest({ query: z.object({ page: z.coerce.number().int().min(1).max(100000).default(1) }) }),
  async (req, res, next) => {
    try {
      const rows = await CookingSession.find({ userId: req.user.id, status: 'completed',
        ai: { $exists: true }, historyHidden: { $ne: true } }).select('title servings endedAt')
        .sort({ endedAt: -1, _id: -1 }).skip((req.query.page - 1) * 10).limit(11).lean();
      sendSuccess(res, { items: rows.slice(0, 10), more: rows.length > 10 });
    } catch (err) { next(err); }
  });
router.get('/current', handler(req => readSession(req.user.id)));
router.get('/:id/substitutions', validateRequest({ params }), (req, res, next) => {
  sessionSubstitutions(req.user.id, req.params.id).then(suggestions => sendSuccess(res, { suggestions })).catch(next);
});
const nutritionQuery = z.strictObject({ includeOptional: z.enum(['true', 'false']).default('false') });
const portion = z.strictObject({
  date: z.iso.date(), meal: z.enum(mealTypes), servings: z.number().min(0.01).max(50).multipleOf(0.01),
  includeOptional: z.boolean().default(false),
});
router.get('/:id/nutrition', validateRequest({ params, query: nutritionQuery }), (req, res, next) => {
  cookingNutrition(req.user.id, req.params.id, req.query.includeOptional === 'true')
    .then(result => sendSuccess(res, result)).catch(next);
});
router.post('/:id/nutrition', validateRequest({ params, body: portion }), (req, res, next) => {
  cookingNutrition(req.user.id, req.params.id, req.body.includeOptional, req.body)
    .then(result => sendSuccess(res, result)).catch(next);
});
const confirmation = z.strictObject({
  revision: z.string().regex(/^[a-f0-9]{64}$/),
  indices: z.array(z.number().int().min(0).lt(RECIPE_LIMITS.ingredients)).min(1)
    .max(RECIPE_LIMITS.ingredients).refine(values => new Set(values).size === values.length).optional(),
});
const consume = (req, res, next) => cookingConsumption(req.user.id, req.params.id, req.method === 'POST' ? req.body : null)
  .then(consumption => sendSuccess(res, { consumption })).catch(next);
router.get('/:id/consumption', validateRequest({ params }), consume);
router.post('/:id/consumption', validateRequest({ params, body: confirmation }), consume);
router.get('/:id', validateRequest({ params }), handler(req => readSession(req.user.id, req.params.id)));
router.patch('/:id', validateRequest({ params, body: transition }),
  handler(req => advanceSession(req.user.id, req.params.id, req.body)));
export default router;
