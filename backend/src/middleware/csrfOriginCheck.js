import { URL } from 'node:url';
import { getEnv } from '../config/env.js';
import { ERROR_CODES } from '../constants/errorCodes.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { AppError } from '../utils/AppError.js';

/**
 * Validates Origin/Referer and a custom request header on cookie-authenticated
 * endpoints (refresh, logout, logout-all) to mitigate CSRF attacks.
 */
export function csrfOriginCheck(req, _res, next) {
  const { corsOrigins } = getEnv();
  const origin = req.headers.origin;
  const referer = req.headers.referer;

  if (origin && !corsOrigins.includes(origin)) {
    next(
      new AppError(
        'Cross-origin request rejected by CSRF protection.',
        HTTP_STATUS.FORBIDDEN,
        ERROR_CODES.CSRF_VALIDATION_FAILED
      )
    );
    return;
  }

  if (!origin && referer) {
    try {
      const refererOrigin = new URL(referer).origin;
      if (!corsOrigins.includes(refererOrigin)) {
        next(
          new AppError(
            'Referer origin rejected by CSRF protection.',
            HTTP_STATUS.FORBIDDEN,
            ERROR_CODES.CSRF_VALIDATION_FAILED
          )
        );
        return;
      }
    } catch {
      next(
        new AppError(
          'Invalid Referer header.',
          HTTP_STATUS.FORBIDDEN,
          ERROR_CODES.CSRF_VALIDATION_FAILED
        )
      );
      return;
    }
  }

  const hasCustomHeader =
    req.headers['x-requested-with'] === 'XMLHttpRequest' ||
    Boolean(req.headers['x-fridgechef-csrf']);

  if (!hasCustomHeader) {
    next(
      new AppError(
        'Missing required CSRF protection header.',
        HTTP_STATUS.FORBIDDEN,
        ERROR_CODES.CSRF_VALIDATION_FAILED
      )
    );
    return;
  }

  next();
}
