import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../middleware/authenticate.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { INGREDIENT_CATEGORIES } from '../constants/ingredientCategories.js';
import { listNutrition, lookupNutrition } from '../services/nutrition/nutritionService.js';
import { sendSuccess } from '../utils/apiResponse.js';

const router = Router();
const name = z.string().trim().min(1).max(120);
const query = z.strictObject({
  search: name.optional(),
  category: z.enum(INGREDIENT_CATEGORIES).optional(),
  page: z.coerce.number().int().min(1).max(1000000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
const body = z.strictObject({ names: z.array(name).min(1).max(100) });

router.use(authenticate);
router.get('/ingredients', validateRequest({ query }), async (req, res) => {
  sendSuccess(res, await listNutrition(req.query));
});
router.post('/lookup', validateRequest({ body }), async (req, res) => {
  sendSuccess(res, { results: await lookupNutrition(req.body.names) });
});

export default router;
