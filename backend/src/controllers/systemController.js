import { attemptReconnectIfNeeded, getDatabaseStatus } from '../config/database.js';
import { APP_INFO, ERROR_CODES } from '../constants/errorCodes.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { sendError, sendSuccess } from '../utils/apiResponse.js';

export function getApiInfo(_req, res) {
  return sendSuccess(res, {
    application: APP_INFO.NAME,
    version: APP_INFO.VERSION,
    status: 'running',
  });
}

export function getHealth(_req, res) {
  return sendSuccess(res, {
    application: APP_INFO.NAME,
    status: 'healthy',
    uptime: Number(process.uptime().toFixed(2)),
    timestamp: new Date().toISOString(),
  });
}

export async function getReadiness(_req, res, next) {
  try {
    let dbStatus = getDatabaseStatus();

    if (!dbStatus.connected) {
      await attemptReconnectIfNeeded();
      dbStatus = getDatabaseStatus();
    }

    if (!dbStatus.connected) {
      return sendError(res, {
        statusCode: HTTP_STATUS.SERVICE_UNAVAILABLE,
        code: ERROR_CODES.DATABASE_UNAVAILABLE,
        message: 'Database connection is unavailable.',
        details: dbStatus,
      });
    }

    return sendSuccess(res, {
      application: APP_INFO.NAME,
      status: 'ready',
      database: dbStatus,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
}
