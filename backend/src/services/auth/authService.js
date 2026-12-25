import { ERROR_CODES } from '../../constants/errorCodes.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { User, USER_ROLES, USER_STATUSES } from '../../models/User.js';
import { AppError } from '../../utils/AppError.js';
import { hashPassword, verifyPassword } from './passwordService.js';
import {
  createSession,
  revokeAllUserSessions,
  revokeSessionByToken,
  rotateRefreshSession,
} from './sessionService.js';
import { signAccessToken } from './tokenService.js';

export function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

export function serializeUser(userDoc) {
  return {
    id: String(userDoc._id || userDoc.id),
    fullName: userDoc.fullName,
    email: userDoc.email,
    role: userDoc.role,
    status: userDoc.status,
    onboardingCompleted: Boolean(userDoc.onboardingCompleted),
    ...(userDoc.deletionRequestedAt && { deletionRequestedAt: userDoc.deletionRequestedAt }),
    lastLoginAt: userDoc.lastLoginAt || null,
    createdAt: userDoc.createdAt || null,
    updatedAt: userDoc.updatedAt || null,
  };
}

/**
 * Registers a new user account, hashes password, and establishes an auth session.
 */
export async function register({ fullName, email, password }) {
  const normalizedEmail = normalizeEmail(email);

  const existing = await User.findOne({ email: normalizedEmail }).lean();
  if (existing) {
    throw new AppError(
      'An account with this email address already exists.',
      HTTP_STATUS.CONFLICT,
      ERROR_CODES.EMAIL_ALREADY_EXISTS
    );
  }

  const passwordHash = await hashPassword(password);

  let user;
  try {
    user = await User.create({
      fullName: fullName.trim(),
      email: normalizedEmail,
      passwordHash,
      role: USER_ROLES.USER,
      status: USER_STATUSES.ACTIVE,
      onboardingCompleted: false,
      lastLoginAt: new Date(),
    });
  } catch (error) {
    if (error?.code === 11000) {
      throw new AppError(
        'An account with this email address already exists.',
        HTTP_STATUS.CONFLICT,
        ERROR_CODES.EMAIL_ALREADY_EXISTS
      );
    }
    throw error;
  }

  const { token: accessToken, expiresIn } = signAccessToken(user);
  const { rawToken: refreshToken } = await createSession(user._id, undefined, user.sessionVersion);

  return {
    user: serializeUser(user),
    accessToken,
    expiresIn,
    refreshToken,
  };
}

/**
 * Authenticates an existing user with email and password.
 */
export async function login({ email, password }) {
  const normalizedEmail = normalizeEmail(email);

  const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');
  if (!user) {
    throw new AppError(
      'Invalid email or password.',
      HTTP_STATUS.UNAUTHORIZED,
      ERROR_CODES.INVALID_CREDENTIALS
    );
  }

  const passwordValid = await verifyPassword(password, user.passwordHash);
  if (!passwordValid) {
    throw new AppError(
      'Invalid email or password.',
      HTTP_STATUS.UNAUTHORIZED,
      ERROR_CODES.INVALID_CREDENTIALS
    );
  }

  if (user.status === USER_STATUSES.DISABLED) {
    throw new AppError(
      'This account has been disabled. Please contact support.',
      HTTP_STATUS.FORBIDDEN,
      ERROR_CODES.ACCOUNT_DISABLED
    );
  }

  user.lastLoginAt = new Date();
  await user.save();

  const { token: accessToken, expiresIn } = signAccessToken(user);
  const { rawToken: refreshToken } = await createSession(user._id, undefined, user.sessionVersion);

  return {
    user: serializeUser(user),
    accessToken,
    expiresIn,
    refreshToken,
  };
}

/**
 * Rotates a refresh session and issues a new short-lived access token.
 */
export async function refresh(rawToken) {
  const { userId, session, rawToken: nextRefreshToken } = await rotateRefreshSession(rawToken);

  const user = await User.findById(userId);
  if (!user) {
    throw new AppError(
      'User account no longer exists.',
      HTTP_STATUS.UNAUTHORIZED,
      ERROR_CODES.UNAUTHORIZED
    );
  }

  if (user.status === USER_STATUSES.DISABLED) {
    await revokeAllUserSessions(user._id);
    throw new AppError(
      'This account has been disabled.',
      HTTP_STATUS.FORBIDDEN,
      ERROR_CODES.ACCOUNT_DISABLED
    );
  }

  if ((session?.sessionVersion ?? 0) !== (user.sessionVersion ?? 0)) {
    await revokeSessionByToken(nextRefreshToken);
    throw new AppError('Session revoked. Sign in again.', 401, ERROR_CODES.TOKEN_INVALID);
  }
  const { token: accessToken, expiresIn } = signAccessToken(user);

  return {
    user: serializeUser(user),
    accessToken,
    expiresIn,
    refreshToken: nextRefreshToken,
  };
}

/**
 * Revokes the current browser refresh session.
 */
export async function logout(rawToken) {
  await revokeSessionByToken(rawToken);
}

/**
 * Invalidate issued access tokens as well as stored refresh sessions.
 */
export async function logoutAll(userId) {
  await User.updateOne({ _id: userId }, { $inc: { sessionVersion: 1 } });
  await revokeAllUserSessions(userId);
}

/**
 * Changes the authenticated user's password and rotates all sessions.
 */
export async function changePassword(userId, { currentPassword, newPassword }) {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) {
    throw new AppError('User not found.', HTTP_STATUS.NOT_FOUND, ERROR_CODES.NOT_FOUND);
  }

  const currentValid = await verifyPassword(currentPassword, user.passwordHash);
  if (!currentValid) {
    throw new AppError(
      'Current password is incorrect.',
      HTTP_STATUS.UNAUTHORIZED,
      ERROR_CODES.INVALID_CREDENTIALS
    );
  }

  // Commit the new password and invalidate prior tokens in the same write.
  const updated = await User.findOneAndUpdate(
    { _id: user._id, passwordHash: user.passwordHash, status: USER_STATUSES.ACTIVE },
    { $set: { passwordHash: await hashPassword(newPassword) }, $inc: { sessionVersion: 1 } },
    { returnDocument: 'after', runValidators: true }
  );
  if (!updated) {
    throw new AppError('Account changed. Sign in again.', HTTP_STATUS.UNAUTHORIZED, ERROR_CODES.TOKEN_INVALID);
  }

  await revokeAllUserSessions(updated._id);
  const { token: accessToken, expiresIn } = signAccessToken(updated);
  const { rawToken: refreshToken } = await createSession(updated._id, undefined, updated.sessionVersion);

  return {
    user: serializeUser(updated),
    accessToken,
    expiresIn,
    refreshToken,
  };
}
