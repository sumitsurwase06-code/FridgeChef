import { Feedback } from '../models/Feedback.js';
import { User } from '../models/User.js';
import { RefreshSession } from '../models/RefreshSession.js';
import { UserPreference } from '../models/UserPreference.js';
import { IngredientScan } from '../models/IngredientScan.js';
import { ChefConversation, SavedChefRecipe } from '../models/ChefConversation.js';
import { CookingSession } from '../models/CookingSession.js';
import { FoodEntry } from '../models/FoodEntry.js';
import { NutritionGoal } from '../models/NutritionGoal.js';
import { MealPlanEvent } from '../models/MealPlanEvent.js';
import { PantryItem } from '../models/PantryItem.js';
import { PlannedMeal } from '../models/PlannedMeal.js';
import { RecipeHistory, RecipeReview } from '../models/RecipeActivity.js';
import { ShoppingList } from '../models/ShoppingList.js';
import { revokeAllUserSessions } from './auth/sessionService.js';
import { auditAdmin } from '../models/AdminEvent.js';
import { AppError } from '../utils/AppError.js';

const fields = 'fullName email role status createdAt updatedAt lastLoginAt onboardingCompleted deletionRequestedAt deleting +initialAdmin';
const pageSize = 12;
const conflict = () => new AppError('Account changed. Refresh and review it again.', 409, 'ACCOUNT_CHANGED');

function view(row) {
  return { id: String(row._id), fullName: row.fullName, email: row.email, role: row.role,
    status: row.status, createdAt: row.createdAt, updatedAt: row.updatedAt, lastLoginAt: row.lastLoginAt,
    onboardingCompleted: row.onboardingCompleted, deletionRequestedAt: row.deletionRequestedAt,
    deleting: !!row.deleting, owner: !!row.initialAdmin };
}

export async function listUsers({ page, search, role, status, pending }) {
  const filter = {};
  if (role) filter.role = role;
  if (status) filter.status = status;
  if (pending) filter.deletionRequestedAt = { $ne: null };
  if (search) {
    const literal = Array.from(search, c => '^$.*+?()[]{}|\\'.includes(c) ? '\\' + c : c).join('');
    const match = new RegExp(literal, 'i');
    filter.$or = [{ fullName: match }, { email: match }];
  }
  const [rows, total] = await Promise.all([
    User.find(filter).select(fields).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * pageSize).limit(pageSize).lean(),
    User.countDocuments(filter),
  ]);
  return { users: rows.map(view), total, pages: Math.ceil(total / pageSize) };
}

export async function accountDetails(id) {
  const user = await User.findById(id).select(fields).lean();
  if (!user) throw new AppError('Account unavailable.', 404, 'NOT_FOUND');
  const sessions = await RefreshSession.countDocuments({ userId: id, revokedAt: null, expiresAt: { $gt: new Date() } });
  return { ...view(user), sessions };
}

const owned = [RefreshSession, UserPreference, IngredientScan, ChefConversation, SavedChefRecipe, CookingSession,
  FoodEntry, NutritionGoal, MealPlanEvent, PantryItem, PlannedMeal, RecipeHistory, RecipeReview, ShoppingList, Feedback];

export async function manageAccount(actor, id, body) {
  const { action, updatedAt, confirmEmail } = body;
  const event = await auditAdmin(actor._id, action, 'pending', id);
  try {
    const target = await accountDetails(id);
    if (String(actor._id) === id || target.owner ||
        (!actor.initialAdmin && (target.role === 'admin' || action === 'promote'))) {
      throw new AppError('This account is protected.', 403, 'FORBIDDEN');
    }
    if (target.deleting && action !== 'delete') throw conflict();
    if (target.updatedAt.toISOString() !== updatedAt) throw conflict();
    const filter = { _id: id, updatedAt: target.updatedAt, initialAdmin: { $ne: true } };
    if (!actor.initialAdmin) filter.role = 'user';
    let update = {};
    switch (action) {
      case 'suspend': filter.status = 'active'; update.status = 'disabled'; break;
      case 'reactivate': filter.status = 'disabled'; update.status = 'active'; break;
      case 'promote':
        filter.role = 'user';
        filter.status = 'active';
        filter.deletionRequestedAt = null;
        update.role = 'admin';
        break;
      case 'demote': filter.role = 'admin'; update.role = 'user'; break;
      case 'revoke': break;
      case 'decline': filter.deletionRequestedAt = { $ne: null }; break;
      case 'delete':
        if (confirmEmail !== target.email) throw new AppError('Email confirmation does not match.', 400, 'VALIDATION_ERROR');
        filter.deletionRequestedAt = { $ne: null };
        filter.role = 'user';
        update = { status: 'disabled', deleting: true };
        break;
      default: throw conflict();
    }
    const changes = action === 'decline' ? { $unset: { deletionRequestedAt: 1 } }
      : { $set: update, $inc: { sessionVersion: 1 } };
    const result = await User.updateOne(filter, changes);
    if (!result.matchedCount) throw conflict();
    if (action === 'delete') {
      // Leave a disabled, retryable account if any collection fails to clean up.
      await Promise.all(owned.map(Model => Model.deleteMany({ userId: id })));
      await RecipeReview.updateMany({ 'reports.reporter': id },
        { $pull: { reports: { reporter: id } }, $inc: { revision: 1 } }, { timestamps: false });
      await User.deleteOne({ _id: id, deleting: true });
    } else if (action !== 'decline') await revokeAllUserSessions(id);
    event.outcome = 'allowed';
  } catch (err) {
    event.outcome = err.statusCode < 500 ? 'denied' : 'failed';
    throw err;
  } finally {
    await event.save();
  }
}
