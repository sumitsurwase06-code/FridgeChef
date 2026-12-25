import { Router } from 'express';
import intakeRoutes from './intakeRoutes.js';
import { z } from 'zod';
import { authenticate } from '../middleware/authenticate.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { INGREDIENT_CATEGORIES } from '../constants/ingredientCategories.js';
import { listNutrition, lookupNutrition } from '../services/nutrition/nutritionService.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { calculationBody } from '../validators/recipeValidator.js';
import { nutritionFor } from '../services/nutrition/calculator.js';
import { getTargets, goalBody, NutritionGoal } from '../models/NutritionGoal.js';

const router = Router();
const handler = action => (req, res, next) => action(req, res).catch(next);
const name = z.string().trim().min(1).max(120);
const query = z.strictObject({
  search: name.optional(),
  category: z.enum(INGREDIENT_CATEGORIES).optional(),
  page: z.coerce.number().int().min(1).max(1000000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
const body = z.strictObject({ names: z.array(name).min(1).max(100) });

router.use(authenticate);
router.use(['/goals', '/intake'], (_req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  next();
});
router.use('/intake', intakeRoutes);
router.get('/goals', handler(async (req, res) => {
  sendSuccess(res, { targets: await getTargets(req.user.id) });
}));
router.put('/goals', validateRequest({ body: goalBody }), handler(async (req, res) => {
  const goal = await NutritionGoal.findOneAndUpdate(
    { userId: req.user.id }, { $set: { targets: req.body } },
    { upsert: true, returnDocument: 'after', runValidators: true }
  );
  sendSuccess(res, { targets: goal.targets });
}));
router.delete('/goals', handler(async (req, res) => {
  await NutritionGoal.deleteOne({ userId: req.user.id });
  res.status(204).end();
}));
router.post('/calculate', validateRequest({ body: calculationBody }), handler(async (req, res) => {
  sendSuccess(res, await nutritionFor(req.body.ingredients, req.body.servings));
}));
router.get('/ingredients', validateRequest({ query }), handler(async (req, res) => {
  sendSuccess(res, await listNutrition(req.query));
}));
router.post('/lookup', validateRequest({ body }), handler(async (req, res) => {
  sendSuccess(res, { results: await lookupNutrition(req.body.names) });
}));

export default router;
