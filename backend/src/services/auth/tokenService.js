import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { getEnv } from '../../config/env.js';
import { ERROR_CODES } from '../../constants/errorCodes.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { AppError } from '../../utils/AppError.js';

const PERMITTED_ALGORITHM = 'HS256';

/**
 * Signs a short-lived JWT access token for an authenticated user.
 * @param {{ id?: string, _id?: unknown, role: string }} user
 * @returns {{ token: string, expiresIn: string }}
 */
export function signAccessToken(user) {
  const env = getEnv();
  const subject = String(user.id || user._id);

  const token = jwt.sign(
    {
      role: user.role,
      sessionVersion: user.sessionVersion ?? 0,
    },
    env.JWT_ACCESS_SECRET,
    {
      algorithm: PERMITTED_ALGORITHM,
      expiresIn: env.ACCESS_TOKEN_TTL,
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
      subject,
      jwtid: crypto.randomUUID(),
    }
  );

  return {
    token,
    expiresIn: env.ACCESS_TOKEN_TTL,
  };
}

/**
 * Verifies a JWT access token signature, expiration, issuer, audience, and algorithm.
 * @param {string} token
 * @returns {{ sub: string, role: string, jti?: string, iat: number, exp: number }}
 */
export function verifyAccessToken(token) {
  const env = getEnv();

  try {
    return jwt.verify(token, env.JWT_ACCESS_SECRET, {
      algorithms: [PERMITTED_ALGORITHM],
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
    });
  } catch (error) {
    if (error?.name === 'TokenExpiredError') {
      throw new AppError(
        'Access token has expired.',
        HTTP_STATUS.UNAUTHORIZED,
        ERROR_CODES.TOKEN_EXPIRED
      );
    }

    throw new AppError(
      'Invalid authentication token.',
      HTTP_STATUS.UNAUTHORIZED,
      ERROR_CODES.TOKEN_INVALID
    );
  }
}

/**
 * Generates a cryptographically secure opaque refresh token.
 * @returns {string}
 */
export function generateOpaqueRefreshToken() {
  return crypto.randomBytes(48).toString('base64url');
}

/**
 * Computes a deterministic SHA-256 hash of an opaque refresh token for storage.
 * @param {string} rawToken
 * @returns {string}
 */
export function hashRefreshToken(rawToken) {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}
