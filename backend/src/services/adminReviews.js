import { z } from 'zod';
import { RecipeReview } from '../models/RecipeActivity.js';
import { Recipe } from '../models/Recipe.js';
import { auditAdmin } from '../models/AdminEvent.js';
import { AppError } from '../utils/AppError.js';

export const reviewQuery = z.strictObject({
  filter: z.enum(['reported', 'visible', 'hidden', 'all']).default('reported'),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  rating: z.coerce.number().int().min(1).max(5).optional(),
  search: z.string().trim().max(100).optional(),
});
export const decision = z.strictObject({
  action: z.enum(['hide', 'restore', 'dismiss', 'delete']),
  revision: z.number().int().nonnegative(),
});

export async function reviewQueue({ filter, page, rating, search }) {
  const query = {};
  if (filter !== 'all') query.hidden = filter === 'hidden' ? true : { $ne: true };
  if (filter === 'reported') query['reports.0'] = { $exists: true };
  if (rating) query.rating = rating;
  if (search) {
    const pattern = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const ids = await Recipe.distinct('_id', { title: pattern });
    query.$or = [{ comment: pattern }, { recipeId: { $in: ids } }];
  }
  const limit = 10;
  const [rows, total] = await Promise.all([
    RecipeReview.find(query).sort({ updatedAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit)
      .select('recipeId rating comment hidden reports.reason updatedAt revision').populate('recipeId', 'title').lean(),
    RecipeReview.countDocuments(query),
  ]);
  return { page, total, pages: Math.ceil(total / limit), reviews: rows.map(row => ({
    id: row._id, title: row.recipeId?.title ?? 'Unavailable recipe', rating: row.rating, comment: row.comment,
    hidden: Boolean(row.hidden), updatedAt: row.updatedAt, revision: row.revision ?? 0,
    reports: (row.reports ?? []).map(report => report.reason),
  })) };
}

export async function moderateReview(actor, id, { action, revision }) {
  const query = { _id: id, ...(revision ? { revision } : { $or: [{ revision: 0 }, { revision: { $exists: false } }] }) };
  if (action !== 'delete') query.hidden = action === 'restore' ? true : { $ne: true };
  if (action === 'dismiss') query['reports.0'] = { $exists: true };
  const event = await auditAdmin(actor, 'review-' + action, 'pending', id);
  try {
    const result = action === 'delete' ? await RecipeReview.deleteOne(query)
      : await RecipeReview.updateOne(query, {
        $set: action === 'hide' ? { hidden: true } : { hidden: false, reports: [] },
        $inc: { revision: 1 },
      }, { timestamps: false });
    if (!(result.deletedCount || result.modifiedCount)) {
      throw new AppError('Review changed. Refresh the queue before deciding.', 409, 'REVIEW_CONFLICT');
    }
    event.outcome = 'allowed';
  } catch (error) {
    event.outcome = 'failed';
    throw error;
  } finally { await event.save(); }
}
