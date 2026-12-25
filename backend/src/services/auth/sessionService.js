import crypto from 'node:crypto';
import { getEnv } from '../../config/env.js';
import { ERROR_CODES } from '../../constants/errorCodes.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { RefreshSession } from '../../models/RefreshSession.js';
import { AppError } from '../../utils/AppError.js';
import { generateOpaqueRefreshToken, hashRefreshToken } from './tokenService.js';

function computeRefreshExpiry() {
  const { REFRESH_TOKEN_TTL_DAYS } = getEnv();
  return new Date(Date.now() + REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);
}

/**
 * Creates a new refresh session in MongoDB, storing only the SHA-256 token hash.
 * @param {string} userId
 * @param {string} [sessionFamilyId]
 */
export async function createSession(userId, sessionFamilyId = crypto.randomUUID(), sessionVersion = 0) {
  const rawToken = generateOpaqueRefreshToken();
  const tokenHash = hashRefreshToken(rawToken);
  const expiresAt = computeRefreshExpiry();

  const session = await RefreshSession.create({
    userId,
    tokenHash,
    sessionVersion,
    sessionFamilyId,
    expiresAt,
  });

  return {
    rawToken,
    session,
  };
}

/**
 * Atomically rotates a refresh session and detects token reuse.
 * If a revoked token is presented, revokes the entire session family.
 * @param {string} rawToken
 */
export async function rotateRefreshSession(rawToken) {
  if (!rawToken || typeof rawToken !== 'string') {
    throw new AppError(
      'Refresh session is missing.',
      HTTP_STATUS.UNAUTHORIZED,
      ERROR_CODES.TOKEN_INVALID
    );
  }

  const tokenHash = hashRefreshToken(rawToken);
  const existingSession = await RefreshSession.findOne({ tokenHash });

  if (!existingSession) {
    throw new AppError(
      'Invalid refresh session.',
      HTTP_STATUS.UNAUTHORIZED,
      ERROR_CODES.TOKEN_INVALID
    );
  }

  // Reuse detection: if already revoked, revoke the entire family
  if (existingSession.revokedAt !== null) {
    await RefreshSession.updateMany(
      { sessionFamilyId: existingSession.sessionFamilyId, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
    throw new AppError(
      'Refresh token reuse detected. Session family revoked.',
      HTTP_STATUS.UNAUTHORIZED,
      ERROR_CODES.REFRESH_REUSE_DETECTED
    );
  }

  if (existingSession.expiresAt <= new Date()) {
    throw new AppError(
      'Refresh session has expired.',
      HTTP_STATUS.UNAUTHORIZED,
      ERROR_CODES.TOKEN_EXPIRED
    );
  }

  // Atomic revocation to prevent concurrent rotation race conditions
  const now = new Date();
  const lockedSession = await RefreshSession.findOneAndUpdate(
    { _id: existingSession._id, revokedAt: null },
    { $set: { revokedAt: now } },
    { returnDocument: 'after' }
  );

  if (!lockedSession) {
    await RefreshSession.updateMany(
      { sessionFamilyId: existingSession.sessionFamilyId, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
    throw new AppError(
      'Concurrent refresh conflict detected. Session family revoked.',
      HTTP_STATUS.UNAUTHORIZED,
      ERROR_CODES.REFRESH_REUSE_DETECTED
    );
  }

  const { rawToken: nextRawToken, session: nextSession } = await createSession(
    existingSession.userId,
    existingSession.sessionFamilyId,
    existingSession.sessionVersion
  );

  await RefreshSession.updateOne(
    { _id: existingSession._id },
    { $set: { replacedBySessionId: nextSession._id } }
  );

  return {
    userId: existingSession.userId,
    rawToken: nextRawToken,
    session: nextSession,
  };
}

/**
 * Revokes a single refresh session by its raw opaque token.
 * @param {string | undefined} rawToken
 */
export async function revokeSessionByToken(rawToken) {
  if (!rawToken || typeof rawToken !== 'string') {
    return;
  }

  const tokenHash = hashRefreshToken(rawToken);
  await RefreshSession.updateOne(
    { tokenHash, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
}

/**
 * Revokes all active refresh sessions for a given user.
 * @param {string} userId
 */
export async function revokeAllUserSessions(userId) {
  await RefreshSession.updateMany(
    { userId, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
}
