import { Router } from 'express';
import * as pantry from '../controllers/pantryController.js';
import { authenticate } from '../middleware/authenticate.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { scanIdParamsSchema } from '../validators/scanValidator.js';
import {
  importScanSchema,
  adjustStockSchema, paginationSchema,
  createPantryItemSchema, updatePantryItemSchema, pantryItemParamsSchema, listPantryItemsQuerySchema,
} from '../validators/pantryValidator.js';

const router = Router();
const id = validateRequest({ params: pantryItemParamsSchema });
const filters = validateRequest({ query: listPantryItemsQuerySchema });
const validateBody = body => validateRequest({ body }, { statusCode: HTTP_STATUS.UNPROCESSABLE_ENTITY });

router.use(authenticate);
router.get('/import-scan/:scanId', validateRequest({ params: scanIdParamsSchema }), pantry.preview);
router.post('/import-scan', validateBody(importScanSchema), pantry.importItems);
router.post('/', validateBody(createPantryItemSchema), pantry.create);
router.get('/', filters, pantry.list);
router.get('/summary', pantry.summary);
router.get('/dashboard', pantry.dashboard);
router.get('/waste', validateRequest({ query: paginationSchema }), pantry.wasteHistory);
router.post('/:itemId/stock', id, validateBody(adjustStockSchema), pantry.stock);
router.get('/expiring', filters, pantry.expiring);
router.get('/:itemId', id, pantry.get);
router.patch('/:itemId', id, validateBody(updatePantryItemSchema), pantry.update);
router.delete('/:itemId', id, pantry.remove);

export default router;
