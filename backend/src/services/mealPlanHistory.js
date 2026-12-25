import { MealPlanEvent } from '../models/MealPlanEvent.js';
import { Recipe } from '../models/Recipe.js';
import { UserPreference } from '../models/UserPreference.js';
import { restrictionCheck } from './recipe/restrictions.js';

function snapshot(row, title) {
  if (!row) return undefined;
  const { recipeId, date, meal, servings } = row;
  return { recipeId, title, date, meal, servings };
}

export async function recordPlanChange(userId, before, after, title, generated = false) {
  try {
    const changed = before && after && String(before.recipeId) !== String(after.recipeId);
    const moved = before && after && (before.date !== after.date || before.meal !== after.meal);
    if (before && after && !changed && !moved && before.servings === after.servings) return;
    const action = generated ? 'generated' : !before ? 'scheduled' : !after ? 'removed'
      : changed ? 'replaced' : moved ? 'moved' : 'edited';
    const oldTitle = before && (!after || changed)
      ? (await Recipe.findOne({ _id: before.recipeId, status: 'published' }).select('title').lean())?.title
      : title;
    await MealPlanEvent.create({
      userId, entryId: (after ?? before)._id, action,
      before: snapshot(before, oldTitle), after: snapshot(after, title),
    });
  } catch {
    // The schedule write already committed on standalone MongoDB. Do not invite duplicate retries.
    console.error('Meal plan history write failed after a successful schedule change.');
  }
}

export async function planHistory(userId, { date, page }) {
  const filter = { userId };
  if (date) filter.$or = [{ 'before.date': date }, { 'after.date': date }];
  const limit = 10;
  const [events, profile] = await Promise.all([
    MealPlanEvent.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit + 1).lean(),
    UserPreference.findOne({ userId }).lean(),
  ]);
  const ids = events.flatMap(event => [event.before, event.after].filter(Boolean).map(row => row.recipeId));
  const recipes = await Recipe.find({ _id: { $in: ids }, status: 'published' })
    .select('title slug catalogKey photoKey diet ingredients allergens').lean();
  const check = restrictionCheck(profile);
  const available = new Map(recipes.map(recipe => [String(recipe._id), {
    title: recipe.title, imageKey: recipe.photoKey ?? recipe.catalogKey ?? recipe.slug, compatibility: check(recipe),
  }]));
  const present = row => row ? { ...row, recipe: available.get(String(row.recipeId)) ?? null } : null;
  return {
    page, hasMore: events.length > limit,
    events: events.slice(0, limit).map(event => ({
      id: String(event._id), action: event.action, createdAt: event.createdAt,
      before: present(event.before), after: present(event.after),
    })),
  };
}
