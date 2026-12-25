import { z } from 'zod';
import { rateLimit } from 'express-rate-limit';
import { User } from '../models/User.js';
import { auditAdmin } from '../models/AdminEvent.js';
import { verifyPassword } from '../services/auth/passwordService.js';
import { sendError, sendSuccess } from '../utils/apiResponse.js';
import { Router } from 'express';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import * as userController from '../controllers/userController.js';
import { authenticate } from '../middleware/authenticate.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { updateProfileBodySchema } from '../validators/authValidator.js';

const router = Router();

router.get('/', authenticate, userController.getMe);

router.patch(
  '/',
  authenticate,
  validateRequest(
    { body: updateProfileBodySchema },
    { statusCode: HTTP_STATUS.UNPROCESSABLE_ENTITY }
  ),
  userController.updateMe
);

router.post('/deletion', authenticate, rateLimit({
  windowMs: 900000, limit: 5, keyGenerator: req => req.user.id, skipSuccessfulRequests: true,
  handler: (_req, res) => sendError(res, { statusCode: 429, code: 'RATE_LIMIT_EXCEEDED', message: 'Try again in 15 minutes.' }),
}), validateRequest({ body: z.strictObject({ password: z.string().min(1).max(256), request: z.boolean() }) }),
async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id).select('+passwordHash');
    if (!user || user.role !== 'user' || !await verifyPassword(req.body.password, user.passwordHash)) {
      return sendError(res, { statusCode: 403, code: 'FORBIDDEN', message: 'Cannot confirm this request.' });
    }
    const request = req.body.request;
    const changed = await User.updateOne({ _id: user._id, role: 'user', status: 'active',
      deleting: { $ne: true }, deletionRequestedAt: request ? null : { $ne: null } },
    request ? { $set: { deletionRequestedAt: new Date() } } : { $unset: { deletionRequestedAt: 1 } });
    if (!changed.matchedCount) return sendError(res, { statusCode: 409, code: 'ACCOUNT_CHANGED', message: 'Refresh your settings.' });
    await auditAdmin(user._id, request ? 'request' : 'withdraw', 'allowed', user._id);
    sendSuccess(res, { requested: request });
  } catch (error) { next(error); }
});

export default router;
