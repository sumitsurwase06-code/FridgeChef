import { ERROR_CODES } from '../constants/errorCodes.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { sendError } from '../utils/apiResponse.js';

export function errorHandler(err, _req, res, _next) {
  let statusCode = err.statusCode || HTTP_STATUS.INTERNAL_SERVER_ERROR;
  let code = err.isOperational && err.code ? err.code : ERROR_CODES.INTERNAL_ERROR;
  let message = err.isOperational ? err.message : 'An unexpected internal server error occurred.';
  let details = err.isOperational ? err.details : undefined;

  if (['MongoServerSelectionError', 'MongoNetworkError', 'MongoNetworkTimeoutError',
    'MongooseServerSelectionError'].includes(err.name)) {
    statusCode = HTTP_STATUS.SERVICE_UNAVAILABLE;
    code = ERROR_CODES.DATABASE_UNAVAILABLE;
    message = 'Database connection interrupted. Check the latest data before retrying.';
    res.set('Retry-After', '5');
  } else if (err.type === 'entity.too.large') {
    statusCode = HTTP_STATUS.PAYLOAD_TOO_LARGE;
    code = ERROR_CODES.PAYLOAD_TOO_LARGE;
    message = 'Request payload exceeds the maximum allowed size.';
  } else if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    statusCode = HTTP_STATUS.BAD_REQUEST;
    code = ERROR_CODES.INVALID_JSON;
    message = 'Malformed JSON in request body.';
  }

  if (statusCode >= 500 && process.env.NODE_ENV !== 'test') {
    console.error(`[ERROR] [req:${res.locals.requestId ?? '-'}] ${err.message}`);
  }

  return sendError(res, { statusCode, code, message, details });
}
