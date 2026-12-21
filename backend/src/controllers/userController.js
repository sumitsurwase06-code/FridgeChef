import { ERROR_CODES } from '../constants/errorCodes.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { User } from '../models/User.js';
import { serializeUser } from '../services/auth/authService.js';
import { AppError } from '../utils/AppError.js';
import { sendSuccess } from '../utils/apiResponse.js';

export async function getMe(req, res, next) {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      throw new AppError(
        'User not found.',
        HTTP_STATUS.NOT_FOUND,
        ERROR_CODES.NOT_FOUND
      );
    }

    return sendSuccess(res, { user: serializeUser(user) }, HTTP_STATUS.OK);
  } catch (error) {
    return next(error);
  }
}

export async function updateMe(req, res, next) {
  try {
    const user = await User.findByIdAndUpdate(
      req.user.id,
      { $set: { fullName: req.body.fullName.trim() } },
      { returnDocument: 'after', runValidators: true }
    );

    if (!user) {
      throw new AppError(
        'User not found.',
        HTTP_STATUS.NOT_FOUND,
        ERROR_CODES.NOT_FOUND
      );
    }

    return sendSuccess(res, { user: serializeUser(user) }, HTTP_STATUS.OK);
  } catch (error) {
    return next(error);
  }
}
