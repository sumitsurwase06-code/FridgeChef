import { auditAdmin } from '../models/AdminEvent.js';
import * as recipes from '../services/recipe/recipeService.js';
import * as activity from '../services/recipe/activityService.js';
import { listHistory, publishedRecipe } from '../services/recipe/matchingService.js';
import { nutritionFor } from '../services/nutrition/calculator.js';
import { getTargets } from '../models/NutritionGoal.js';
import { getCompatibility, getRecipeMatch, listRecipeMatches, listRecommendations, listSaved } from '../services/recipe/matchingService.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { sendSuccess } from '../utils/apiResponse.js';

const handler = action => (req, res, next) => action(req, res).catch(next);

export const nutrition = handler(async (req, res) => {
  const { recipeId } = req.params;
  const recipe = await publishedRecipe(recipeId);
  const { servings = recipe.servings, includeOptional } = req.query;
  const ingredients = recipe.ingredients.filter(row => includeOptional || !row.optional)
    .map(row => ({ ...row, quantity: row.quantity * servings / recipe.servings }));
  const [nutrition, dailyTargets] = await Promise.all([
    nutritionFor(ingredients, servings), getTargets(req.user.id),
  ]);
  res.set('Cache-Control', 'private, no-store');
  sendSuccess(res, { recipeId, includeOptional, dailyTargets, ...nutrition });
});

export const history = handler(async (req, res) => {
  sendSuccess(res, await listHistory(req.user.id, req.query));
});

export const clearHistory = handler(async (req, res) => {
  await activity.clearHistory(req.user.id);
  res.status(HTTP_STATUS.NO_CONTENT).end();
});

export const record = handler(async (req, res) => {
  await activity.recordActivity(req.user.id, req.params.recipeId, req.body.event);
  res.status(HTTP_STATUS.NO_CONTENT).end();
});

export const reviews = handler(async (req, res) => {
  sendSuccess(res, await activity.listReviews(req.user.id, req.params.recipeId, req.query.page));
});

export const review = handler(async (req, res) => {
  const fields = req.method === 'PUT' ? req.body : null;
  sendSuccess(res, await activity.changeReview(req.user.id, req.params.recipeId, fields));
});

export const saved = handler(async (req, res) => {
  sendSuccess(res, await listSaved(req.user.id, req.query));
});

export const bookmark = handler(async (req, res) => {
  sendSuccess(res, await recipes.setSaved(req.user.id, req.params.recipeId, req.method === 'PUT'));
});

export const compatibility = handler(async (req, res) => {
  sendSuccess(res, await getCompatibility(req.user.id, req.params.recipeId));
});

export const recommendations = handler(async (req, res) => {
  sendSuccess(res, await listRecommendations(req.user.id, req.query));
});

export const matches = handler(async (req, res) => {
  sendSuccess(res, await listRecipeMatches(req.user.id, req.query));
});

export const match = handler(async (req, res) => {
  sendSuccess(res, await getRecipeMatch(req.user.id, req.params.recipeId, req.query.servings));
});

export const list = handler(async (req, res) => {
  sendSuccess(res, await recipes.listRecipes(req.user, req.query));
});

export const get = handler(async (req, res) => {
  sendSuccess(res, { recipe: await recipes.getRecipe(req.user, req.params) });
});

export const create = handler(async (req, res) => {
  const recipe = await recipes.createRecipe(req.user.id, req.body, req.file);
  await auditAdmin(req.user.id, 'recipe-create', 'allowed', recipe.id);
  sendSuccess(res, { recipe }, HTTP_STATUS.CREATED);
});

export const update = handler(async (req, res) => {
  const recipe = await recipes.updateRecipe(req.params.recipeId, req.body, req.file);
  await auditAdmin(req.user.id, 'recipe-update', 'allowed', recipe.id);
  sendSuccess(res, { recipe });
});

export const remove = handler(async (req, res) => {
  await recipes.deleteRecipe(req.params.recipeId);
  await auditAdmin(req.user.id, 'recipe-delete', 'allowed', req.params.recipeId);
  res.status(HTTP_STATUS.NO_CONTENT).end();
});

export const report = handler(async (req, res) => {
  await activity.reportReview(req.user.id, req.params.recipeId, req.params.reviewId, req.body);
  res.status(204).end();
});
