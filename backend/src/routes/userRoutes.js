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

export default router;
