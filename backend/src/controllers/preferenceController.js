import { ERROR_CODES } from '../constants/errorCodes.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { User } from '../models/User.js';
import { UserPreference } from '../models/UserPreference.js';
import { serializeUser } from '../services/auth/authService.js';
import { AppError } from '../utils/AppError.js';
import { sendSuccess } from '../utils/apiResponse.js';

function deduplicateStrings(items = []) {
  const seen = new Set();
  const result = [];
  for (const item of items) {
    const trimmed = String(item).trim();
    const key = trimmed.toLowerCase();
    if (trimmed && !seen.has(key)) {
      seen.add(key);
      result.push(trimmed);
    }
  }
  return result;
}

function buildPreferencePayload(body) {
  return {
    dietaryPreference: body.dietaryPreference,
    preferredCuisines: deduplicateStrings(body.preferredCuisines),
    allergies: deduplicateStrings(body.allergies),
    excludedIngredients: deduplicateStrings(body.excludedIngredients),
    defaultServings: body.defaultServings,
    maximumCookingTime: body.maximumCookingTime,
    cookingExperience: body.cookingExperience,
    preferHighProtein: Boolean(body.preferHighProtein),
  };
}

export async function getPreferences(req, res, next) {
  try {
    const preferences = await UserPreference.findOne({ userId: req.user.id });
    return sendSuccess(
      res,
      { preferences: preferences ? preferences.toJSON() : null },
      HTTP_STATUS.OK
    );
  } catch (error) {
    return next(error);
  }
}

export async function updatePreferences(req, res, next) {
  try {
    const payload = buildPreferencePayload(req.body);

    const preferences = await UserPreference.findOneAndUpdate(
      { userId: req.user.id },
      { $set: { userId: req.user.id, ...payload } },
      { returnDocument: 'after', upsert: true, runValidators: true, setDefaultsOnInsert: true }
    );

    return sendSuccess(
      res,
      { preferences: preferences.toJSON() },
      HTTP_STATUS.OK
    );
  } catch (error) {
    return next(error);
  }
}

export async function completeOnboarding(req, res, next) {
  try {
    const payload = buildPreferencePayload(req.body);

    const preferences = await UserPreference.findOneAndUpdate(
      { userId: req.user.id },
      { $set: { userId: req.user.id, ...payload } },
      { returnDocument: 'after', upsert: true, runValidators: true, setDefaultsOnInsert: true }
    );

    const user = await User.findByIdAndUpdate(
      req.user.id,
      { $set: { onboardingCompleted: true } },
      { returnDocument: 'after' }
    );

    if (!user) {
      throw new AppError(
        'User not found.',
        HTTP_STATUS.NOT_FOUND,
        ERROR_CODES.NOT_FOUND
      );
    }

    return sendSuccess(
      res,
      {
        user: serializeUser(user),
        preferences: preferences.toJSON(),
      },
      HTTP_STATUS.OK
    );
  } catch (error) {
    return next(error);
  }
}
