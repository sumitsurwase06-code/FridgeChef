import { countResponse } from './services/runtimeMetrics.js';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { ERROR_CODES } from './constants/errorCodes.js';
import { HTTP_STATUS } from './constants/httpStatus.js';
import { errorHandler } from './middleware/errorHandler.js';
import { notFoundHandler } from './middleware/notFoundHandler.js';
import { requestIdMiddleware } from './middleware/requestId.js';
import { createRequestLogger } from './middleware/requestLogger.js';
import apiV1Routes from './routes/index.js';
import { AppError } from './utils/AppError.js';

/**
 * Creates and configures the Express application instance.
 * Separated from server.js for testability and clean architecture.
 * @param {{ corsOrigins?: string[], isTest?: boolean }} options
 */
export function createApp(options = {}) {
  const {
    corsOrigins = ['http://localhost:5173'],
    isTest = process.env.NODE_ENV === 'test',
  } = options;

  const app = express();

  app.disable('x-powered-by');
  app.use(requestIdMiddleware);
  app.use('/api/v1', countResponse);
  app.use(helmet());

  app.use(
    cors({
      origin(origin, callback) {
        // Allow requests without Origin header (e.g. curl, server-to-server, Supertest)
        if (!origin || corsOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(
          new AppError(
            'Origin not allowed by CORS policy.',
            HTTP_STATUS.FORBIDDEN,
            ERROR_CODES.CORS_FORBIDDEN
          )
        );
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: [
        'Content-Type',
        'Authorization',
        'X-Request-Id',
        'X-Requested-With',
        'X-FridgeChef-CSRF',
      ],
    })
  );

  app.use(cookieParser());
  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: true, limit: '100kb' }));
  app.use(createRequestLogger(isTest));

  app.use('/api/v1', apiV1Routes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
