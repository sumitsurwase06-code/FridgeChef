import path from 'node:path';
import multer from 'multer';
import { getEnv } from '../config/env.js';
import { ERROR_CODES } from '../constants/errorCodes.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { AppError } from '../utils/AppError.js';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

export function uploadImageMiddleware(req, res, next) {
  const { MAX_IMAGE_SIZE_MB } = getEnv();
  const maxBytes = MAX_IMAGE_SIZE_MB * 1024 * 1024;

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: maxBytes,
      files: 1,
      fields: 5,
    },
    fileFilter(_req, file, cb) {
      const ext = path.extname(file.originalname || '').toLowerCase();
      if (
        !ALLOWED_MIME_TYPES.has(file.mimetype) ||
        (ext && !ALLOWED_EXTENSIONS.has(ext))
      ) {
        cb(
          new AppError(
            'Unsupported image format. Only JPEG, PNG, and WebP images are allowed.',
            HTTP_STATUS.BAD_REQUEST,
            ERROR_CODES.UNSUPPORTED_IMAGE_FORMAT
          )
        );
        return;
      }
      cb(null, true);
    },
  }).single('image');

  upload(req, res, (err) => {
    if (!err) {
      if (!req.file || !req.file.buffer) {
        next(
          new AppError(
            'An ingredient image file is required.',
            HTTP_STATUS.BAD_REQUEST,
            ERROR_CODES.INVALID_IMAGE
          )
        );
        return;
      }
      next();
      return;
    }

    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        next(
          new AppError(
            `Image exceeds the maximum allowed size of ${MAX_IMAGE_SIZE_MB} MB.`,
            HTTP_STATUS.PAYLOAD_TOO_LARGE,
            ERROR_CODES.IMAGE_TOO_LARGE
          )
        );
        return;
      }
      next(
        new AppError(
          'Invalid multipart image upload.',
          HTTP_STATUS.BAD_REQUEST,
          ERROR_CODES.INVALID_IMAGE
        )
      );
      return;
    }

    next(err);
  });
}
