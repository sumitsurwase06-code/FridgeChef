import { withDirectory } from '../services/ingredientDirectory.js';
import { ERROR_CODES } from '../constants/errorCodes.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { User, USER_STATUSES } from '../models/User.js';
import { verifyAccessToken } from '../services/auth/tokenService.js';
import { AppError } from '../utils/AppError.js';

/**
 * Verifies the Bearer JWT access token and loads the active authenticated user.
 */
export async function authenticate(req, _res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError(
        'Authentication is required.',
        HTTP_STATUS.UNAUTHORIZED,
        ERROR_CODES.UNAUTHORIZED
      );
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new AppError(
        'Authentication token is missing.',
        HTTP_STATUS.UNAUTHORIZED,
        ERROR_CODES.UNAUTHORIZED
      );
    }

    const payload = verifyAccessToken(token);
    const user = await User.findById(payload.sub,
      'status sessionVersion role onboardingCompleted email fullName', { lean: true });

    if (!user) {
      throw new AppError(
        'Authenticated user account no longer exists.',
        HTTP_STATUS.UNAUTHORIZED,
        ERROR_CODES.UNAUTHORIZED
      );
    }

    if (user.status === USER_STATUSES.DISABLED) {
      throw new AppError(
        'This account has been disabled.',
        HTTP_STATUS.FORBIDDEN,
        ERROR_CODES.ACCOUNT_DISABLED
      );
    }

    if ((payload.sessionVersion ?? 0) !== (user.sessionVersion ?? 0)) {
      throw new AppError('Session revoked. Sign in again.', 401, ERROR_CODES.TOKEN_INVALID);
    }

    req.user = {
      id: String(user._id),
      role: user.role,
      status: user.status,
      onboardingCompleted: Boolean(user.onboardingCompleted),
      email: user.email,
      fullName: user.fullName,
    };

    await withDirectory(next);
  } catch (error) {
    next(error);
  }
}
