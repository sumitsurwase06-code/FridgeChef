import { Router } from 'express';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import * as authController from '../controllers/authController.js';
import { authenticate } from '../middleware/authenticate.js';
import {
  loginRateLimiter,
  refreshRateLimiter,
  registerRateLimiter,
} from '../middleware/authRateLimiter.js';
import { csrfOriginCheck } from '../middleware/csrfOriginCheck.js';
import { validateRequest } from '../middleware/validateRequest.js';
import {
  changePasswordBodySchema,
  loginBodySchema,
  registerBodySchema,
} from '../validators/authValidator.js';

const router = Router();

router.post(
  '/register',
  registerRateLimiter,
  validateRequest(
    { body: registerBodySchema },
    { statusCode: HTTP_STATUS.UNPROCESSABLE_ENTITY }
  ),
  authController.register
);

router.post(
  '/login',
  loginRateLimiter,
  validateRequest(
    { body: loginBodySchema },
    { statusCode: HTTP_STATUS.UNPROCESSABLE_ENTITY }
  ),
  authController.login
);

router.post(
  '/refresh',
  refreshRateLimiter,
  csrfOriginCheck,
  authController.refresh
);

router.post('/logout', csrfOriginCheck, authController.logout);

router.post(
  '/logout-all',
  csrfOriginCheck,
  authenticate,
  authController.logoutAll
);

router.post(
  '/change-password',
  authenticate,
  validateRequest(
    { body: changePasswordBodySchema },
    { statusCode: HTTP_STATUS.UNPROCESSABLE_ENTITY }
  ),
  authController.changePassword
);

export default router;
