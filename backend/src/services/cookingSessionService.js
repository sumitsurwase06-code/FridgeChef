import { loadChefRecipe, measuredRows } from './ai/chefMeasures.js';
import mongoose from 'mongoose';
import { loadInventory } from './recipe/matchingService.js';
import { substitutions } from './recipe/substitutions.js';
import { FoodEntry } from '../models/FoodEntry.js';
import { entryView } from './nutrition/intake.js';
import { nutritionFor } from './nutrition/calculator.js';
import { CookingSession } from '../models/CookingSession.js';
import { Recipe } from '../models/Recipe.js';
import { RecipeHistory } from '../models/RecipeActivity.js';
import { UserPreference } from '../models/UserPreference.js';
import { restrictionCheck } from './recipe/restrictions.js';
import { AppError } from '../utils/AppError.js';
import { ERROR_CODES } from '../constants/errorCodes.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';

function conflict(message = 'Session changed. Reload before continuing.') {
  return new AppError(message, HTTP_STATUS.CONFLICT, ERROR_CODES.COOKING_SESSION_CONFLICT);
}

function present(session) {
  const { title, servings, baseServings, steps, step, allergens, status, createdAt, endedAt } = session;
  const until = session.pausedAt ?? endedAt ?? new Date();
  return {
    id: session.id, version: session.__v, recipeId: session.ai ? null : String(session.recipeId),
    ...(session.ai && { source: 'ai', notes: session.ai.notes, measured: !!session.ingredients.length }),
    timers: session.timers.map(timer => ({
      id: timer.id, label: timer.label, seconds: timer.seconds, paused: !timer.deadline,
      remainingMs: timer.deadline ? Math.max(0, timer.deadline.getTime() - Date.now()) : timer.pausedRemaining,
    })),
    imageKey: session.imageKey,
    title, servings, steps, step, allergens, status, startedAt: createdAt, endedAt: endedAt ?? null,
    elapsedSeconds: Math.max(0, Math.floor((until - createdAt - session.pausedMs) / 1000)),
    ingredients: session.ai && !session.ingredients.length ? session.ai.ingredients : session.ingredients.map(({ name, quantity, unit, category, notes, optional }) => ({
      ...(session.ai && { amount: quantity + ' ' + unit }),
      name, quantity: Number((quantity * servings / baseServings).toPrecision(12)), unit, category, notes, optional,
    })),
  };
}



export async function startSession(userId, source) {
  const { recipeId, servings } = source;
  const ai = !recipeId;
  const [recipe, profile] = await Promise.all([
    ai ? loadChefRecipe(userId, source) : Recipe.findOne({ _id: recipeId, status: 'published' }).lean(),
    UserPreference.findOne({ userId }).lean(),
  ]);
  if (!recipe) throw new AppError('Recipe not found.', HTTP_STATUS.NOT_FOUND, ERROR_CODES.RECIPE_NOT_FOUND);
  const check = restrictionCheck(profile)(ai
    ? { diet: profile?.dietaryPreference, allergens: [], ingredients: recipe.ingredients }
    : recipe);
  if (check.status === 'conflict') {
    throw new AppError('Recipe conflicts with saved dietary settings.', HTTP_STATUS.UNPROCESSABLE_ENTITY,
      ERROR_CODES.MEAL_RESTRICTION_CONFLICT, check.conflicts);
  }
  const { title, ingredients, steps, allergens } = recipe;
  try {
    return present(await CookingSession.create({ userId, recipeId, title, steps, allergens,
      ...(ai ? { ingredients: measuredRows(recipe, source.measures), ai: {
        ingredients: ingredients.map((row, i) => ({ name: row.name, amount: source.measures
          ? source.measures[i].quantity + ' ' + source.measures[i].unit : row.amount })),
        notes: recipe.notes, estimate: recipe.perServing,
      } } : { ingredients }),
      imageKey: recipe.photoKey ?? recipe.catalogKey ?? recipe.slug,
      baseServings: ai ? servings ?? recipe.servings : recipe.servings, servings: servings ?? recipe.servings }));
  } catch (error) {
    if (error.code === 11000) throw conflict('Resume or cancel your current session first.');
    throw error;
  }
}

async function findSession(userId, id) {
  const session = await CookingSession.findOne({ userId, _id: id });
  if (!session) throw new AppError('Cooking session not found.', HTTP_STATUS.NOT_FOUND, ERROR_CODES.NOT_FOUND);
  return session;
}

export async function cookingNutrition(userId, id, includeOptional, portion) {
  const session = await findSession(userId, id);
  if (session.ai && !session.ingredients.length) throw conflict('Review quantities before starting.');
  if (session.status !== 'completed') throw conflict('Finish cooking before logging a meal.');
  if (portion && portion.servings > session.servings) {
    throw new AppError('Portion exceeds the cooked servings.', 400, ERROR_CODES.VALIDATION_ERROR);
  }
  const key = { userId, cookingSessionId: session._id };
  const existing = await FoodEntry.findOne(key).lean();
  if (existing) return { entry: entryView(existing) };
  const rows = session.ingredients.filter(row => includeOptional || !row.optional);
  const calculated = await nutritionFor(rows, session.baseServings);
  const estimated = !!session.ai && calculated.perServing.caloriesKcal == null;
  const perServing = estimated ? session.ai.estimate : calculated.perServing;
  if (!portion) return { perServing, estimated };
  const record = { ...key, aiEstimate: estimated, name: session.title, recipeId: session.recipeId, includeOptional,
    date: portion.date, meal: portion.meal, servings: portion.servings, perServing };
  try {
    return { entry: entryView(await FoodEntry.create(record)) };
  } catch (error) {
    if (error.code !== 11000) throw error;
    return { entry: entryView(await FoodEntry.findOne(key).lean()) };
  }
}

export async function sessionSubstitutions(userId, id) {
  const session = await findSession(userId, id);
  if (session.ai) throw conflict('Substitutions require a catalog recipe.');
  if (session.endedAt) throw conflict('This cooking session has ended.');
  const [inventory, profile] = await Promise.all([loadInventory(userId), UserPreference.findOne({ userId }).lean()]);
  return substitutions(present(session).ingredients, inventory, profile);
}

export async function readSession(userId, id) {
  const session = id ? await findSession(userId, id) : await CookingSession.findOne({ userId, endedAt: null });
  // A lost completion response is recovered by reloading the session, not replaying steps.
  if (session?.status === 'completed' && session.historyPending) return recordCompletion(session);
  return session ? present(session) : null;
}

// A retry after an interrupted completion uses the original timestamp.
async function recordCompletion(session) {
  if (session.historyPending) {
    const { userId, recipeId } = session;
    await RecipeHistory.updateOne({ userId, recipeId }, { $max: { cookedAt: session.endedAt } }, { upsert: true });
    await CookingSession.updateOne({ _id: session._id, userId }, { $unset: { historyPending: 1 } });
  }
  return present(session);
}

function adjustTimer(session, { action, label, seconds, timerId }, now) {
  if (action === 'timer-start') {
    if (session.timers.length >= 8) throw conflict('Remove a timer before adding another.');
    session.timers.push({ label, seconds, deadline: new Date(now + seconds * 1000) });
    return;
  }
  const timer = session.timers.id(timerId);
  if (!timer) throw conflict();
  if (action === 'timer-remove') timer.deleteOne();
  else if (action === 'timer-pause') {
    if (!timer.deadline || timer.deadline.getTime() <= now) throw conflict();
    timer.pausedRemaining = timer.deadline.getTime() - now;
    timer.deadline = undefined;
  } else {
    if (action === 'timer-resume' && timer.deadline) throw conflict();
    const duration = action === 'timer-restart' ? timer.seconds * 1000 : timer.pausedRemaining;
    timer.deadline = new Date(now + duration);
    timer.pausedRemaining = undefined;
  }
}

export async function advanceSession(userId, id, body) {
  const { action, version } = body;
  const session = await findSession(userId, id);
  if (action === 'complete' && session.status === 'completed' && version === session.__v - 1) {
    return recordCompletion(session);
  }
  if (session.__v !== version || session.endedAt) throw conflict();
  const now = new Date();
  if (action.startsWith('timer-')) {
    adjustTimer(session, body, now.getTime());
  } else if (session.status === 'paused') {
    if (!['resume', 'cancel'].includes(action)) throw conflict('Resume before continuing.');
    session.pausedMs += Math.max(0, now - session.pausedAt);
    session.pausedAt = undefined;
    session.status = 'active';
  } else if (action === 'resume') throw conflict('Session is already active.');

  if (action === 'next' || action === 'previous') {
    const step = session.step + (action === 'next' ? 1 : -1);
    if (step < 1 || step > session.steps.length) throw conflict('No further step in that direction.');
    session.step = step;
  } else if (action === 'pause') {
    session.status = 'paused';
    session.pausedAt = now;
  } else if (action === 'cancel' || action === 'complete') {
    if (action === 'complete' && session.step !== session.steps.length) throw conflict('Reach the last step first.');
    session.status = action === 'complete' ? 'completed' : 'cancelled';
    session.endedAt = now;
    session.timers = [];
    session.historyPending = action === 'complete' && !session.ai;
  }
  try {
    await session.save();
  } catch (error) {
    if (error instanceof mongoose.Error.VersionError) throw conflict();
    throw error;
  }
  return recordCompletion(session);
}
