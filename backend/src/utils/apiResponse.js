import { HTTP_STATUS } from '../constants/httpStatus.js';

/**
 * Sends a standardized success response.
 */
export function sendSuccess(res, data = {}, statusCode = HTTP_STATUS.OK, meta = {}) {
  return res.status(statusCode).json({
    success: true,
    data,
    meta: {
      requestId: res.locals.requestId ?? null,
      ...meta,
    },
  });
}

/**
 * Sends a standardized error response.
 */
export function sendError(res, { statusCode, code, message, details }) {
  const errorPayload = {
    code,
    message,
    requestId: res.locals.requestId ?? null,
  };

  if (details !== undefined) {
    errorPayload.details = details;
  }

  return res.status(statusCode).json({
    success: false,
    error: errorPayload,
  });
}
