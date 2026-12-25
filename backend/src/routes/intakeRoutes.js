import { Router } from 'express';
import { z } from 'zod';
import { validateRequest } from '../middleware/validateRequest.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { FoodEntry } from '../models/FoodEntry.js';
import { mealTypes } from '../constants/mealTypes.js';
import { nutritionInsights } from '../services/nutrition/insights.js';
import { nutritionReport } from '../services/nutrition/reports.js';
import { dailyIntake, entryView, logFood, intakeTrends } from '../services/nutrition/intake.js';

const date = z.iso.date();
const objectId = z.string().regex(/^[a-f0-9]{24}$/i);
const params = z.strictObject({ entryId: objectId });
const portion = z.strictObject({
  date, meal: z.enum(mealTypes), servings: z.number().min(0.01).max(50).multipleOf(0.01),
});
const grams = z.number().min(0).max(10000).optional();
const body = z.union([
  portion.extend({ recipeId: objectId, includeOptional: z.boolean().default(true) }),
  portion.extend({
    name: z.string().trim().min(1).max(120),
    perServing: z.strictObject({
      caloriesKcal: z.number().min(0).max(50000),
      proteinG: grams, carbsG: grams, fatG: grams, fiberG: grams,
      sodiumMg: z.number().min(0).max(100000).optional(),
    }),
  }),
]);

const router = Router();
const handler = action => (req, res, next) => action(req, res).catch(next);
const reportQuery = z.strictObject({
  date: date.refine(value => value >= '0001-01-01' && value <= '9999-12-26'),
  period: z.enum(['week', 'month']),
});
router.get('/report', validateRequest({ query: reportQuery }), handler(async (req, res) => {
  sendSuccess(res, await nutritionReport(req.user.id, req.query.date, req.query.period));
}));
router.get('/insights', validateRequest({ query: z.strictObject({ date: date.refine(v => v >= '0001-01-07') }) }),
  handler(async (req, res) => {
    sendSuccess(res, await nutritionInsights(req.user.id, req.query.date));
  }));
const trendQuery = z.strictObject({
  end: date.refine(value => value >= '0001-01-30'),
  days: z.enum(['7', '30']),
});
router.get('/trends', validateRequest({ query: trendQuery }), handler(async (req, res) => {
  sendSuccess(res, await intakeTrends(req.user.id, req.query.end, Number(req.query.days)));
}));
router.get('/', validateRequest({ query: z.strictObject({ date }) }), handler(async (req, res) => {
  sendSuccess(res, await dailyIntake(req.user.id, req.query.date));
}));
router.post('/', validateRequest({ body }), handler(async (req, res) => {
  sendSuccess(res, { entry: await logFood(req.user.id, req.body) }, 201);
}));
router.patch('/:entryId', validateRequest({ params, body: portion.partial().refine(v => Object.keys(v).length > 0) }),
  handler(async (req, res) => {
    const entry = await FoodEntry.findOneAndUpdate(
      { _id: req.params.entryId, userId: req.user.id },
      { $set: req.body }, { runValidators: true, returnDocument: 'after' }
    );
    sendSuccess(res, { entry: entryView(entry) });
  }));
router.delete('/:entryId', validateRequest({ params }), handler(async (req, res) => {
  const entry = await FoodEntry.findOneAndDelete({ _id: req.params.entryId, userId: req.user.id });
  sendSuccess(res, { entry: entryView(entry) });
}));
export default router;
