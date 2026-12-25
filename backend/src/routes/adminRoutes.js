import { feedbackAdmin } from './feedbackRoutes.js';
import { systemHealth } from '../services/systemHealth.js';
import { reviewQueue, reviewQuery, decision, moderateReview } from '../services/adminReviews.js';
import { runtime } from '../services/runtimeMetrics.js';
import { getEnv } from '../config/env.js';
import { nutritionDirectory, nutritionChange, saveNutrition } from '../services/adminNutrition.js';
import { catalog, change, saveIngredient } from '../services/adminIngredients.js';
import { listUsers, accountDetails, manageAccount } from '../services/adminUsers.js';
import { adminOverview } from '../services/adminOverview.js';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { authenticate } from '../middleware/authenticate.js';
import { authorize } from '../middleware/authorize.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { User, USER_ROLES, USER_STATUSES } from '../models/User.js';
import { AdminEvent, auditAdmin } from '../models/AdminEvent.js';
import { verifyPassword } from '../services/auth/passwordService.js';
import { sendSuccess, sendError } from '../utils/apiResponse.js';

const router = Router();
const adminOnly = authorize(USER_ROLES.ADMIN);
const handle = fn => (req, res, next) => fn(req, res, next).catch(next);

router.use((_req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  next();
}, authenticate, (req, res, next) => {
  adminOnly(req, res, error => {
    if (!error) return next();
    auditAdmin(req.user.id, 'access', 'denied').then(() => next(error)).catch(next);
  });
});

router.use('/feedback', feedbackAdmin);
router.get('/access', handle(async (req, res) => {
  await auditAdmin(req.user.id, 'access', 'allowed');
  const owner = await User.exists({ _id: req.user.id, initialAdmin: true });
  sendSuccess(res, { role: req.user.role, permissions: ['activity:read', 'overview:read', 'users:manage', 'recipes:manage', 'ingredients:manage', 'nutrition:manage', 'ai:read', 'reviews:manage', 'system:read', 'feedback:manage',
    ...(owner ? ['roles:manage'] : [])] });
}));

router.get('/system', handle(async (_req, res) => sendSuccess(res, await systemHealth())));

router.get('/ai', (_req, res) => {
  const env = getEnv();
  sendSuccess(res, { ...runtime.monitoring(), configured: Boolean(env.GEMINI_API_KEY),
    rates: { input: env.CHEF_INPUT_USD_PER_MILLION ?? null, output: env.CHEF_OUTPUT_USD_PER_MILLION ?? null } });
});

router.get('/nutrition', handle(async (_req, res) => sendSuccess(res, { items: await nutritionDirectory() })));
router.post('/nutrition', validateRequest({ body: nutritionChange }), handle(async (req, res) => {
  const record = await saveNutrition(req.body);
  await auditAdmin(req.user.id, req.body.revision === null ? 'nutrition-create' : 'nutrition-update', 'allowed', record._id);
  sendSuccess(res, { saved: true });
}));

router.get('/ingredients', handle(async (_req, res) => sendSuccess(res, catalog())));
router.post('/ingredients', validateRequest({ body: change }), handle(async (req, res) => {
  await saveIngredient(req.body);
  await auditAdmin(req.user.id, req.body.create ? 'ingredient-create' : 'ingredient-update', 'allowed');
  sendSuccess(res, { saved: true });
}));

router.get('/overview', handle(async (req, res) => {
  await auditAdmin(req.user.id, 'overview', 'allowed');
  sendSuccess(res, await adminOverview());
}));

const limit = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 5, keyGenerator: req => req.user.id,
  standardHeaders: true, legacyHeaders: false, skipSuccessfulRequests: true,
  handler: handle(async (req, res) => {
    await auditAdmin(req.user.id, req.body?.action ?? 'activity', 'limited', req.params.id);
    sendError(res, { statusCode: 429, code: 'RATE_LIMIT_EXCEEDED', message: 'Try again in 15 minutes.' });
  }),
});

const confirmation = z.strictObject({ password: z.string().min(1).max(256) });
const confirmAdmin = handle(async (req, res, next) => {
  const actor = req.user.id;
  const user = await User.findOne({ _id: actor, role: USER_ROLES.ADMIN, status: USER_STATUSES.ACTIVE })
    .select('+passwordHash +initialAdmin');
  if (!user || !await verifyPassword(req.body.password, user.passwordHash)) {
    await auditAdmin(actor, req.body.action ?? 'activity', 'denied', req.params.id);
    return sendError(res, { statusCode: 403, code: 'CONFIRMATION_FAILED', message: 'Could not confirm access.' });
  }
  req.admin = user;
  next();
});

const params = z.strictObject({ id: z.string().regex(/^[a-f0-9]{24}$/) });
router.get('/reviews', validateRequest({ query: reviewQuery }), handle(async (req, res) => {
  sendSuccess(res, await reviewQueue(req.query));
}));
router.post('/reviews/:id', validateRequest({ params, body: decision }), handle(async (req, res) => {
  await moderateReview(req.user.id, req.params.id, req.body);
  sendSuccess(res, { action: req.body.action });
}));

const query = z.strictObject({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  search: z.string().trim().max(100).optional(),
  role: z.enum(['user', 'admin']).optional(), status: z.enum(['active', 'disabled']).optional(),
  pending: z.literal('true').optional(),
});
router.get('/users', validateRequest({ query }), handle(async (req, res) => {
  await auditAdmin(req.user.id, 'users', 'allowed');
  sendSuccess(res, await listUsers(req.query));
}));
router.get('/users/:id', validateRequest({ params }), handle(async (req, res) => {
  const account = await accountDetails(req.params.id);
  await auditAdmin(req.user.id, 'details', 'allowed', req.params.id);
  sendSuccess(res, { account });
}));
const mutation = confirmation.extend({
  action: z.enum(['suspend', 'reactivate', 'revoke', 'promote', 'demote', 'delete', 'decline']),
  updatedAt: z.iso.datetime(), confirmEmail: z.string().trim().max(254).optional(),
});
router.post('/users/:id', validateRequest({ params, body: mutation }), limit, confirmAdmin, handle(async (req, res) => {
  await manageAccount(req.admin, req.params.id, req.body);
  sendSuccess(res, { action: req.body.action });
}));

router.post('/activity', validateRequest({ body: confirmation }), limit, confirmAdmin, handle(async (req, res) => {
  await auditAdmin(req.user.id, 'activity', 'allowed');
  const events = await AdminEvent.find().select('action outcome actor target at').sort({ at: -1, _id: -1 }).limit(25).lean();
  sendSuccess(res, { events });
}));

export default router;
