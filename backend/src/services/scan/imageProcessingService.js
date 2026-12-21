import { Buffer } from 'node:buffer';
import sharp from 'sharp';
import { ERROR_CODES } from '../../constants/errorCodes.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { AppError } from '../../utils/AppError.js';

export const MAX_RAW_DIMENSION = 8192;
export const MAX_DECODED_PIXELS = 25_000_000;
export const AI_TARGET_MAX_DIMENSION = 1600;

const SUPPORTED_SIGNATURES = Object.freeze({
  jpeg: (buf) =>
    buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff,
  png: (buf) =>
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a,
  webp: (buf) =>
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP',
});

/**
 * Validates actual file signature bytes rather than trusting client-supplied MIME or extension.
 * @param {Buffer} buffer
 * @returns {'jpeg' | 'png' | 'webp'}
 */
export function detectImageSignature(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    throw new AppError(
      'Uploaded file is empty or not a valid image.',
      HTTP_STATUS.BAD_REQUEST,
      ERROR_CODES.INVALID_IMAGE
    );
  }

  if (SUPPORTED_SIGNATURES.jpeg(buffer)) return 'jpeg';
  if (SUPPORTED_SIGNATURES.png(buffer)) return 'png';
  if (SUPPORTED_SIGNATURES.webp(buffer)) return 'webp';

  throw new AppError(
    'Unsupported image format. Only JPEG, PNG, and WebP images are allowed.',
    HTTP_STATUS.BAD_REQUEST,
    ERROR_CODES.UNSUPPORTED_IMAGE_FORMAT
  );
}

/**
 * Validates decoded dimensions, pixel count, strips EXIF/metadata, and resizes safely
 * for AI provider submission. Never logs image buffers.
 * @param {Buffer} rawBuffer
 * @returns {Promise<{ buffer: Buffer, mimeType: string, width: number, height: number }>}
 */
export async function validateAndProcessImage(rawBuffer) {
  detectImageSignature(rawBuffer);

  let metadata;
  try {
    metadata = await sharp(rawBuffer, {
      limitInputPixels: MAX_DECODED_PIXELS,
      failOn: 'error',
    }).metadata();
  } catch (error) {
    if (error?.message?.includes('pixel limit')) {
      throw new AppError(
        'Image pixel count exceeds the maximum allowed limit.',
        HTTP_STATUS.BAD_REQUEST,
        ERROR_CODES.INVALID_IMAGE
      );
    }
    throw new AppError(
      'Uploaded image is corrupted or cannot be decoded.',
      HTTP_STATUS.BAD_REQUEST,
      ERROR_CODES.INVALID_IMAGE
    );
  }

  const { width, height, format } = metadata;
  if (
    !width ||
    !height ||
    width > MAX_RAW_DIMENSION ||
    height > MAX_RAW_DIMENSION ||
    width * height > MAX_DECODED_PIXELS
  ) {
    throw new AppError(
      `Image dimensions exceed maximum allowed limits (${MAX_RAW_DIMENSION}px).`,
      HTTP_STATUS.BAD_REQUEST,
      ERROR_CODES.INVALID_IMAGE
    );
  }

  if (!['jpeg', 'png', 'webp'].includes(format)) {
    throw new AppError(
      'Unsupported decoded image format. Only JPEG, PNG, and WebP are allowed.',
      HTTP_STATUS.BAD_REQUEST,
      ERROR_CODES.UNSUPPORTED_IMAGE_FORMAT
    );
  }

  try {
    // Re-encode without .withMetadata() to strip EXIF/GPS/XMP metadata
    const pipeline = sharp(rawBuffer, {
      limitInputPixels: MAX_DECODED_PIXELS,
      failOn: 'error',
    })
      .rotate()
      .resize({
        width: AI_TARGET_MAX_DIMENSION,
        height: AI_TARGET_MAX_DIMENSION,
        fit: 'inside',
        withoutEnlargement: true,
      });

    let processedBuffer;
    let mimeType;

    if (format === 'png') {
      processedBuffer = await pipeline.png({ compressionLevel: 8 }).toBuffer();
      mimeType = 'image/png';
    } else if (format === 'webp') {
      processedBuffer = await pipeline.webp({ quality: 85 }).toBuffer();
      mimeType = 'image/webp';
    } else {
      processedBuffer = await pipeline.jpeg({ quality: 85, mozjpeg: false }).toBuffer();
      mimeType = 'image/jpeg';
    }

    const outMeta = await sharp(processedBuffer).metadata();

    return {
      buffer: processedBuffer,
      mimeType,
      width: outMeta.width || width,
      height: outMeta.height || height,
    };
  } catch {
    throw new AppError(
      'Failed to decode and sanitize uploaded image.',
      HTTP_STATUS.BAD_REQUEST,
      ERROR_CODES.INVALID_IMAGE
    );
  }
}
