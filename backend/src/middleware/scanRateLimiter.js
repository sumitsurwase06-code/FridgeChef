import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { getEnv } from '../config/env.js';
import { ERROR_CODES } from '../constants/errorCodes.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { sendError } from '../utils/apiResponse.js';

export const scanRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: () => getEnv().SCAN_RATE_LIMIT_PER_HOUR,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.user?.id || ipKeyGenerator(req.ip || '127.0.0.1'),
  skip: () => process.env.NODE_ENV === 'test',
  handler(_req, res) {
    return sendError(res, {
      statusCode: HTTP_STATUS.TOO_MANY_REQUESTS,
      code: ERROR_CODES.RATE_LIMIT_EXCEEDED,
      message:
        'Hourly AI scan limit reached. Please try again later or enter ingredients manually.',
    });
  },
});
