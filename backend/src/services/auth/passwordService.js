import { Buffer } from 'node:buffer';
import bcrypt from 'bcryptjs';
import { getEnv } from '../../config/env.js';
import { ERROR_CODES } from '../../constants/errorCodes.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { AppError } from '../../utils/AppError.js';

export const MIN_PASSWORD_LENGTH = 12;
export const MAX_PASSWORD_BYTES = 72;

/**
 * Ensures password satisfies minimum length and bcrypt's 72-byte UTF-8 limit
 * without silent truncation.
 * @param {string} password
 */
export function assertPasswordPolicy(password) {
  if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
    throw new AppError(
      `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`,
      HTTP_STATUS.UNPROCESSABLE_ENTITY,
      ERROR_CODES.VALIDATION_ERROR
    );
  }

  const byteLength = Buffer.byteLength(password, 'utf8');
  if (byteLength > MAX_PASSWORD_BYTES) {
    throw new AppError(
      `Password must not exceed ${MAX_PASSWORD_BYTES} bytes.`,
      HTTP_STATUS.UNPROCESSABLE_ENTITY,
      ERROR_CODES.VALIDATION_ERROR
    );
  }
}

/**
 * Hashes a plaintext password using bcryptjs with configured work factor.
 * @param {string} password
 * @returns {Promise<string>}
 */
export async function hashPassword(password) {
  assertPasswordPolicy(password);
  const { BCRYPT_WORK_FACTOR } = getEnv();
  return bcrypt.hash(password, BCRYPT_WORK_FACTOR);
}

/**
 * Compares a plaintext password against a stored bcrypt hash.
 * Rejects passwords exceeding 72 UTF-8 bytes without silent truncation.
 * @param {string} password
 * @param {string} passwordHash
 * @returns {Promise<boolean>}
 */
export async function verifyPassword(password, passwordHash) {
  if (typeof password !== 'string' || !passwordHash) {
    return false;
  }
  if (Buffer.byteLength(password, 'utf8') > MAX_PASSWORD_BYTES) {
    return false;
  }
  return bcrypt.compare(password, passwordHash);
}
