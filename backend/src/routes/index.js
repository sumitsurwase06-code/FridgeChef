import adminRoutes from './adminRoutes.js';
import { Router } from 'express';
import { databaseUnavailable } from '../config/database.js';
import { clearRefreshCookie } from '../controllers/authController.js';
import { csrfOriginCheck } from '../middleware/csrfOriginCheck.js';
import { ERROR_CODES } from '../constants/errorCodes.js';
import { sendError } from '../utils/apiResponse.js';
import authRoutes from './authRoutes.js';
import pantryRoutes from './pantryRoutes.js';
import preferenceRoutes from './preferenceRoutes.js';
import recipeRoutes from './recipeRoutes.js';
import nutritionRoutes from './nutritionRoutes.js';
import mealPlanRoutes from './mealPlanRoutes.js';
import chefRoutes from './chefRoutes.js';
import cookingSessionRoutes from './cookingSessionRoutes.js';
import shoppingListRoutes from './shoppingListRoutes.js';
import scanRoutes from './scanRoutes.js';
import systemRoutes from './systemRoutes.js';
import feedbackRoutes from './feedbackRoutes.js';
import userRoutes from './userRoutes.js';

const router = Router();

router.use('/', systemRoutes);
// Sign-out can still clear the browser cookie, but cannot promise server-side revocation.
router.post(['/auth/logout', '/auth/logout-all'],
  (_req, _res, next) => databaseUnavailable() ? next() : next('route'),
  csrfOriginCheck, (_req, res) => {
    clearRefreshCookie(res);
    return sendError(res, {
      statusCode: 503, code: ERROR_CODES.DATABASE_UNAVAILABLE,
      message: 'Local sign-out completed. Server session revocation is unavailable.',
    });
  });
// Avoid buffering writes during a known outage. Health and readiness stay reachable.
router.use((_req, res, next) => {
  if (!databaseUnavailable()) return next();
  res.set('Retry-After', '5');
  return sendError(res, {
    statusCode: 503, code: ERROR_CODES.DATABASE_UNAVAILABLE,
    message: 'Database temporarily unavailable. Check the latest data before retrying.',
  });
});
router.use('/admin', adminRoutes);
router.use('/auth', authRoutes);
router.use('/feedback', feedbackRoutes);
router.use('/me', userRoutes);
router.use('/', preferenceRoutes);
router.use('/scans', scanRoutes);

router.use('/pantry', pantryRoutes);
router.use('/recipes', recipeRoutes);
router.use('/nutrition', nutritionRoutes);
router.use('/meal-plans', mealPlanRoutes);
router.use('/chef', chefRoutes);
router.use('/cooking-sessions', cookingSessionRoutes);
router.use('/shopping-lists', shoppingListRoutes);

export default router;
