import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../middleware/authenticate.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { auditAdmin } from '../models/AdminEvent.js';
import { Feedback } from '../models/Feedback.js';
import { sendSuccess, sendError } from '../utils/apiResponse.js';

const scenarios = {
  Account: ['Register, finish onboarding and check your preferences after signing in again.', '/app/profile'],
  Pantry: ['Add a sample ingredient, edit its quantity and check it after refreshing.', '/app/pantry'],
  Scanner: ['Scan an ingredient photo without personal details. Check that you can correct the result before saving.', '/app/scan'],
  Recipes: ['Find and save a recipe. Reopen it from Saved recipes and check the ingredients.', '/app/recipes'],
  Planning: ['Schedule a meal, change the day and check that it appears only on the new date.', '/app/meal-planner'],
  Shopping: ['Add an item, check it off and verify the change after refreshing.', '/app/shopping-list'],
  Cooking: ['Start guided cooking from a recipe. Move forward and back and check the step instructions.', '/app/recipes'],
  Nutrition: ['Log a sample meal and check the daily totals. Remove it and confirm the totals return to their previous values.', '/app/nutrition/diary'],
  Chef: ['Ask for a meal using two ingredients. Check the answer or how clearly the app explains an unavailable service.', '/app/ai-chef'],
};

const router = Router();
export const feedbackAdmin = Router();
const handle = fn => (req, res, next) => fn(req, res).catch(next);
const params = z.strictObject({ id: z.string().regex(/^[a-f\d]{24}$/i) });
const revision = z.number().int().nonnegative();
const notes = z.string().trim().max(1000);
const conflict = res => sendError(res, { statusCode: 409, code: 'FEEDBACK_CHANGED',
  message: 'This report has changed. Refresh to see its latest status.' });

router.use(authenticate, (_req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  next();
});
router.get('/', handle(async (req, res) => {
  const reports = await Feedback.find({ userId: req.user.id }, '-userId').lean();
  sendSuccess(res, { scenarios, reports });
}));

const submission = z.strictObject({
  scenario: z.enum(Object.keys(scenarios)),
  outcome: z.enum(['passed', 'friction', 'blocked']),
  device: z.enum(['Phone', 'Tablet', 'Desktop']),
  browser: z.enum(['Chrome', 'Edge', 'Safari', 'Firefox', 'Other']),
  notes,
}).refine(body => body.outcome === 'passed' || body.notes.length > 0);

router.post('/', validateRequest({ body: submission }), handle(async (req, res) => {
  try {
    await Feedback.create({ ...req.body, userId: req.user.id,
      priority: { blocked: 1, friction: 2, passed: 3 }[req.body.outcome],
      status: req.body.outcome === 'passed' ? 'passed' : 'new' });
    sendSuccess(res, {}, 201);
  } catch (error) {
    if (error.code === 11000) return conflict(res);
    throw error;
  }
}));

router.post('/:id/retest', validateRequest({ params, body: z.strictObject({
  revision, resolved: z.boolean(), notes,
}).refine(body => body.resolved || body.notes.length > 0) }), handle(async (req, res) => {
  const body = req.body;
  const result = await Feedback.updateOne({ _id: req.params.id, userId: req.user.id,
    revision: body.revision, status: 'retest' }, {
    $set: { status: body.resolved ? 'verified' : 'new', retestNotes: body.notes },
    $inc: { revision: 1 },
  });
  if (!result.modifiedCount) return conflict(res);
  sendSuccess(res);
}));

const query = z.strictObject({
  status: z.enum(['new', 'reviewing', 'retest', 'verified', 'passed']).default('new'),
  page: z.coerce.number().int().min(1).max(100000).default(1),
});
feedbackAdmin.get('/', validateRequest({ query }), handle(async (req, res) => {
  const { status, page } = req.query;
  const limit = 15;
  const [reports, totals] = await Promise.all([
    Feedback.find({ status }, '-userId').sort({ priority: 1, updatedAt: -1, _id: 1 })
      .skip((page - 1) * limit).limit(limit + 1).lean(),
    Feedback.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
  ]);
  sendSuccess(res, { reports: reports.slice(0, limit), more: reports.length > limit,
    counts: Object.fromEntries(totals.map(row => [row._id, row.count])) });
}));

feedbackAdmin.post('/:id', validateRequest({ params, body: z.strictObject({
  revision, priority: z.number().int().min(1).max(3),
  status: z.enum(['reviewing', 'retest']), response: z.string().trim().min(1).max(500),
}) }), handle(async (req, res) => {
  const { revision, ...change } = req.body;
  const result = await Feedback.updateOne({ _id: req.params.id, revision,
    status: { $in: ['new', 'reviewing'] } }, { $set: change, $inc: { revision: 1 } });
  if (!result.modifiedCount) return conflict(res);
  await auditAdmin(req.user.id, 'feedback', 'allowed', req.params.id);
  sendSuccess(res);
}));

export default router;
