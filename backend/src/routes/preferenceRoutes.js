import { Router } from 'express';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import * as preferenceController from '../controllers/preferenceController.js';
import { authenticate } from '../middleware/authenticate.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { preferenceBodySchema } from '../validators/preferenceValidator.js';

const router = Router();

router.get('/preferences', authenticate, preferenceController.getPreferences);

router.put(
  '/preferences',
  authenticate,
  validateRequest(
    { body: preferenceBodySchema },
    { statusCode: HTTP_STATUS.UNPROCESSABLE_ENTITY }
  ),
  preferenceController.updatePreferences
);

router.post(
  '/onboarding/complete',
  authenticate,
  validateRequest(
    { body: preferenceBodySchema },
    { statusCode: HTTP_STATUS.UNPROCESSABLE_ENTITY }
  ),
  preferenceController.completeOnboarding
);

export default router;
