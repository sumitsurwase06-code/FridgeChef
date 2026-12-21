import { Router } from 'express';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import * as scanController from '../controllers/scanController.js';
import { authenticate } from '../middleware/authenticate.js';
import { scanRateLimiter } from '../middleware/scanRateLimiter.js';
import { uploadImageMiddleware } from '../middleware/uploadImage.js';
import { validateRequest } from '../middleware/validateRequest.js';
import {
  confirmScanBodySchema,
  listScansQuerySchema,
  manualScanBodySchema,
  scanIdParamsSchema,
} from '../validators/scanValidator.js';

const router = Router();

router.use(authenticate);

router.post(
  '/',
  scanRateLimiter,
  uploadImageMiddleware,
  scanController.createScan
);

router.post(
  '/manual',
  validateRequest(
    { body: manualScanBodySchema },
    { statusCode: HTTP_STATUS.UNPROCESSABLE_ENTITY }
  ),
  scanController.createManualScan
);

router.get(
  '/',
  validateRequest(
    { query: listScansQuerySchema },
    { statusCode: HTTP_STATUS.UNPROCESSABLE_ENTITY }
  ),
  scanController.listScans
);

router.get(
  '/:scanId',
  validateRequest(
    { params: scanIdParamsSchema },
    { statusCode: HTTP_STATUS.BAD_REQUEST }
  ),
  scanController.getScanById
);

router.post(
  '/:scanId/confirm',
  validateRequest(
    { params: scanIdParamsSchema, body: confirmScanBodySchema },
    { statusCode: HTTP_STATUS.UNPROCESSABLE_ENTITY }
  ),
  scanController.confirmScan
);

router.delete(
  '/:scanId',
  validateRequest(
    { params: scanIdParamsSchema },
    { statusCode: HTTP_STATUS.BAD_REQUEST }
  ),
  scanController.deleteScan
);

export default router;
