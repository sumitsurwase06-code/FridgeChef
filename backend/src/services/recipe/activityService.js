import mongoose from 'mongoose';
import { RecipeHistory, RecipeReview } from '../../models/RecipeActivity.js';
import { Recipe } from '../../models/Recipe.js';
import { AppError } from '../../utils/AppError.js';
import { ERROR_CODES } from '../../constants/errorCodes.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';

async function requirePublished(recipeId) {
  if (!await Recipe.exists({ _id: recipeId, status: 'published' })) {
    throw new AppError('Recipe not found.', HTTP_STATUS.NOT_FOUND, ERROR_CODES.RECIPE_NOT_FOUND);
  }
}

export async function recordActivity(userId, recipeId, event) {
  await requirePublished(recipeId);
  const field = event === 'cooked' ? 'cookedAt' : 'viewedAt';
  await RecipeHistory.updateOne({ userId, recipeId }, { $max: { [field]: new Date() } }, { upsert: true });
}

export async function clearHistory(userId) {
  await RecipeHistory.deleteMany({ userId });
}

export async function ratingSummaries(ids) {
  const rows = await RecipeReview.aggregate([
    { $match: { recipeId: { $in: ids.map(id => new mongoose.Types.ObjectId(id)) } } },
    { $group: { _id: '$recipeId', average: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  return new Map(rows.map(row => [String(row._id), { average: Number(row.average.toFixed(1)), count: row.count }]));
}

export async function listReviews(userId, recipeId, page) {
  await requirePublished(recipeId);
  const limit = 5;
  const [summary, mine, reviews] = await Promise.all([
    ratingSummaries([recipeId]),
    RecipeReview.findOne({ recipeId, userId }).select('rating comment -_id').lean(),
    RecipeReview.find({ recipeId }).sort({ updatedAt: -1, _id: -1 }).skip((page - 1) * limit)
      .limit(limit).select('rating comment updatedAt userId -_id').lean(),
  ]);
  const rating = summary.get(recipeId.toLowerCase()) ?? { average: null, count: 0 };
  return {
    rating, mine, page, totalPages: Math.ceil(rating.count / limit),
    reviews: reviews.map(({ userId: author, ...row }) => ({ ...row, own: String(author) === String(userId) })),
  };
}

export async function changeReview(userId, recipeId, fields) {
  await requirePublished(recipeId);
  if (fields) {
    await RecipeReview.updateOne({ recipeId, userId }, { $set: fields }, { upsert: true, runValidators: true });
  } else {
    await RecipeReview.deleteOne({ recipeId, userId });
  }
  return listReviews(userId, recipeId, 1);
}
