import { HTTP_STATUS } from '../constants/httpStatus.js';
import * as scanService from '../services/scan/scanService.js';
import { sendSuccess } from '../utils/apiResponse.js';

export async function createScan(req, res, next) {
  try {
    const source = req.body?.source === 'camera' ? 'camera' : 'upload';
    const scan = await scanService.processImageScan({
      userId: req.user.id,
      rawBuffer: req.file.buffer,
      source,
    });

    return sendSuccess(res, { scan }, HTTP_STATUS.CREATED);
  } catch (error) {
    return next(error);
  }
}

export async function createManualScan(req, res, next) {
  try {
    const scan = await scanService.createManualScan({
      userId: req.user.id,
      ingredients: req.body.ingredients,
    });

    return sendSuccess(res, { scan }, HTTP_STATUS.CREATED);
  } catch (error) {
    return next(error);
  }
}

export async function listScans(req, res, next) {
  try {
    const result = await scanService.listUserScans({
      userId: req.user.id,
      ...req.query,
    });

    return sendSuccess(res, result, HTTP_STATUS.OK);
  } catch (error) {
    return next(error);
  }
}

export async function getScanById(req, res, next) {
  try {
    const scan = await scanService.getUserScanById({
      userId: req.user.id,
      scanId: req.params.scanId,
    });

    return sendSuccess(res, { scan }, HTTP_STATUS.OK);
  } catch (error) {
    return next(error);
  }
}

export async function confirmScan(req, res, next) {
  try {
    const { scan, alreadyConfirmed } = await scanService.confirmUserScan({
      userId: req.user.id,
      scanId: req.params.scanId,
      ingredients: req.body.ingredients,
    });

    return sendSuccess(res, { scan, alreadyConfirmed }, HTTP_STATUS.OK);
  } catch (error) {
    return next(error);
  }
}

export async function deleteScan(req, res, next) {
  try {
    await scanService.deleteUserScan({
      userId: req.user.id,
      scanId: req.params.scanId,
    });

    return res.status(HTTP_STATUS.NO_CONTENT).send();
  } catch (error) {
    return next(error);
  }
}
