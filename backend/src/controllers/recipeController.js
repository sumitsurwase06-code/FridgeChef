import * as recipes from '../services/recipe/recipeService.js';
import * as activity from '../services/recipe/activityService.js';
import { listHistory } from '../services/recipe/matchingService.js';
import { getCompatibility, getRecipeMatch, listRecipeMatches, listRecommendations, listSaved } from '../services/recipe/matchingService.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { sendSuccess } from '../utils/apiResponse.js';

const handler = action => (req, res, next) => action(req, res).catch(next);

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
  const recipe = await recipes.createRecipe(req.user.id, req.body);
  sendSuccess(res, { recipe }, HTTP_STATUS.CREATED);
});

export const update = handler(async (req, res) => {
  sendSuccess(res, { recipe: await recipes.updateRecipe(req.params.recipeId, req.body) });
});

export const remove = handler(async (req, res) => {
  await recipes.deleteRecipe(req.params.recipeId);
  res.status(HTTP_STATUS.NO_CONTENT).end();
});
