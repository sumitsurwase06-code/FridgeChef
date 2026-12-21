import { ERROR_CODES } from '../constants/errorCodes.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { AppError } from '../utils/AppError.js';

/**
 * Centralized Zod validation middleware factory.
 * Validates req.body, req.query, and/or req.params against provided schemas.
 * @param {{ body?: import('zod').ZodTypeAny, query?: import('zod').ZodTypeAny, params?: import('zod').ZodTypeAny }} schemas
 */
export function validateRequest(
  schemas = {},
  { statusCode = HTTP_STATUS.BAD_REQUEST } = {}
) {
  return (req, _res, next) => {
    try {
      if (schemas.body) {
        req.body = schemas.body.parse(req.body);
      }
      if (schemas.query) {
        req.query = schemas.query.parse(req.query);
      }
      if (schemas.params) {
        req.params = schemas.params.parse(req.params);
      }
      next();
    } catch (error) {
      if (error?.name === 'ZodError') {
        const details = error.issues.map((issue) => ({
          field: issue.path.join('.'),
          message: issue.message,
        }));
        next(
          new AppError(
            'Request validation failed.',
            statusCode,
            ERROR_CODES.VALIDATION_ERROR,
            details
          )
        );
        return;
      }
      next(error);
    }
  };
}
