import { catalog } from '../services/adminIngredients.js';
import { uploadImageMiddleware } from '../middleware/uploadImage.js';
import { Recipe } from '../models/Recipe.js';
import { INGREDIENT_CATEGORIES, INGREDIENT_UNITS } from '../constants/ingredientCategories.js';
import { CUISINE_OPTIONS, COOKING_EXPERIENCES, DIETARY_PREFERENCES } from '../models/UserPreference.js';
import { sendSuccess, sendError } from '../utils/apiResponse.js';
import { getEnv } from '../config/env.js';
import { Router } from 'express';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import * as recipes from '../controllers/recipeController.js';
import { authenticate } from '../middleware/authenticate.js';
import { authorize } from '../middleware/authorize.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { USER_ROLES } from '../models/User.js';
import {
  createRecipeSchema, updateRecipeSchema, idParams, slugParams, recipeFilters, matchFilters, matchOptions,
  activityBody, historyFilters, reviewBody, reviewPage, reportBody,
  nutritionOptions,
} from '../validators/recipeValidator.js';

const router = Router();
const admin = authorize(USER_ROLES.ADMIN);
const id = validateRequest({ params: idParams });
const body = schema => validateRequest({ body: schema }, { statusCode: HTTP_STATUS.UNPROCESSABLE_ENTITY });

function withPhoto(req, res, next) {
  if (!req.is('multipart/form-data')) return next();
  uploadImageMiddleware(req, res, error => {
    if (error) return next(error);
    try {
      if (Object.keys(req.body).length !== 1 || typeof req.body.recipe !== 'string') throw new Error();
      req.body = JSON.parse(req.body.recipe);
    } catch {
      return sendError(res, { statusCode: 400, code: 'VALIDATION_ERROR', message: 'Invalid recipe submission.' });
    }
    next();
  });
}

router.use(authenticate);
router.get('/editor-options', admin, (_req, res) => {
  res.set('Cache-Control', 'private, no-store');
  sendSuccess(res, { cuisines: CUISINE_OPTIONS, diets: DIETARY_PREFERENCES, difficulties: COOKING_EXPERIENCES,
    directory: catalog().items, categories: INGREDIENT_CATEGORIES, units: INGREDIENT_UNITS, maxMB: getEnv().MAX_IMAGE_SIZE_MB });
});
router.get('/:recipeId/photo', id, async (req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  try {
    const filter = { _id: req.params.recipeId };
    if (req.user.role !== USER_ROLES.ADMIN) filter.status = 'published';
    const recipe = await Recipe.findOne(filter).select('customPhoto photoKey');
    if (!recipe?.customPhoto || (req.query.key && req.query.key !== recipe.photoKey)) {
      return sendError(res, { statusCode: 404, code: 'NOT_FOUND', message: 'Photo unavailable.' });
    }
    res.type('image/webp').send(recipe.customPhoto);
  } catch (error) { next(error); }
});
router.use(['/matches', '/saved'], (_req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  next();
});
router.get('/', validateRequest({ query: recipeFilters }), recipes.list);
router.get('/saved', validateRequest({ query: matchFilters }), recipes.saved);
router.get('/history', validateRequest({ query: historyFilters }), recipes.history);
router.delete('/history', recipes.clearHistory);
router.put('/:recipeId/history', id, body(activityBody), recipes.record);
router.get('/:recipeId/reviews', id, validateRequest({ query: reviewPage }), recipes.reviews);
router.post('/:recipeId/reviews/:reviewId/report',
  validateRequest({ params: idParams.extend({ reviewId: idParams.shape.recipeId }) }), body(reportBody), recipes.report);
router.put('/:recipeId/reviews/me', id, body(reviewBody), recipes.review);
router.delete('/:recipeId/reviews/me', id, recipes.review);
router.put('/:recipeId/saved', id, recipes.bookmark);
router.delete('/:recipeId/saved', id, recipes.bookmark);
router.get('/recommendations', validateRequest({ query: matchFilters }), recipes.recommendations);
router.get('/:recipeId/compatibility', id, recipes.compatibility);
router.get('/matches', validateRequest({ query: matchFilters }), recipes.matches);
router.get('/:recipeId/match', id, validateRequest({ query: matchOptions }), recipes.match);
router.get('/:recipeId/nutrition', id, validateRequest({ query: nutritionOptions }), recipes.nutrition);
router.get('/slug/:slug', validateRequest({ params: slugParams }), recipes.get);
router.get('/:recipeId', id, recipes.get);
router.post('/', admin, withPhoto, body(createRecipeSchema), recipes.create);
router.patch('/:recipeId', admin, id, withPhoto, body(updateRecipeSchema), recipes.update);
router.delete('/:recipeId', admin, id, recipes.remove);

export default router;
