import * as pantry from '../services/pantry/pantryService.js';
import { getDashboard } from '../services/pantry/dashboardService.js';
import { importScan, previewImport } from '../services/pantry/importService.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';

const handler = action => (req, res, next) => action(req, res).catch(next);

export const dashboard = handler(async (req, res) => {
  sendSuccess(res, await getDashboard(req.user.id));
});

export const stock = handler(async (req, res) => {
  const item = await pantry.adjustStock(req.user.id, req.params.itemId, req.body);
  sendSuccess(res, { item });
});

export const wasteHistory = handler(async (req, res) => {
  sendSuccess(res, await pantry.getWasteHistory(req.user.id, req.query));
});

export const preview = handler(async (req, res) => {
  sendSuccess(res, await previewImport(req.user.id, req.params.scanId));
});

export const importItems = handler(async (req, res) => {
  sendSuccess(res, await importScan(req.user.id, req.body));
});

export const create = handler(async (req, res) => {
  const item = await pantry.createPantryItem(req.user.id, req.body);
  sendSuccess(res, { item }, HTTP_STATUS.CREATED);
});

export const list = handler(async (req, res) => {
  sendSuccess(res, await pantry.listPantryItems(req.user.id, req.query));
});

export const expiring = handler(async (req, res) => {
  sendSuccess(res, await pantry.listPantryItems(req.user.id, req.query, true));
});

export const summary = handler(async (req, res) => {
  sendSuccess(res, await pantry.getPantrySummary(req.user.id));
});

export const get = handler(async (req, res) => {
  const item = await pantry.getPantryItemById(req.user.id, req.params.itemId);
  sendSuccess(res, { item });
});

export const update = handler(async (req, res) => {
  const item = await pantry.updatePantryItem(req.user.id, req.params.itemId, req.body);
  sendSuccess(res, { item });
});

export const remove = handler(async (req, res) => {
  await pantry.deletePantryItem(req.user.id, req.params.itemId);
  res.status(HTTP_STATUS.NO_CONTENT).end();
});
