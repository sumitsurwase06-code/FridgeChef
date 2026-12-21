import { Router } from 'express';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import * as recipes from '../controllers/recipeController.js';
import { authenticate } from '../middleware/authenticate.js';
import { authorize } from '../middleware/authorize.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { USER_ROLES } from '../models/User.js';
import {
  createRecipeSchema, updateRecipeSchema, idParams, slugParams, recipeFilters, matchFilters, matchOptions,
  activityBody, historyFilters, reviewBody, reviewPage,
} from '../validators/recipeValidator.js';

const router = Router();
const admin = authorize(USER_ROLES.ADMIN);
const id = validateRequest({ params: idParams });
const body = schema => validateRequest({ body: schema }, { statusCode: HTTP_STATUS.UNPROCESSABLE_ENTITY });

router.use(authenticate);
router.get('/', validateRequest({ query: recipeFilters }), recipes.list);
router.get('/saved', validateRequest({ query: matchFilters }), recipes.saved);
router.get('/history', validateRequest({ query: historyFilters }), recipes.history);
router.delete('/history', recipes.clearHistory);
router.put('/:recipeId/history', id, body(activityBody), recipes.record);
router.get('/:recipeId/reviews', id, validateRequest({ query: reviewPage }), recipes.reviews);
router.put('/:recipeId/reviews/me', id, body(reviewBody), recipes.review);
router.delete('/:recipeId/reviews/me', id, recipes.review);
router.put('/:recipeId/saved', id, recipes.bookmark);
router.delete('/:recipeId/saved', id, recipes.bookmark);
router.get('/recommendations', validateRequest({ query: matchFilters }), recipes.recommendations);
router.get('/:recipeId/compatibility', id, recipes.compatibility);
router.get('/matches', validateRequest({ query: matchFilters }), recipes.matches);
router.get('/:recipeId/match', id, validateRequest({ query: matchOptions }), recipes.match);
router.get('/slug/:slug', validateRequest({ params: slugParams }), recipes.get);
router.get('/:recipeId', id, recipes.get);
router.post('/', admin, body(createRecipeSchema), recipes.create);
router.patch('/:recipeId', admin, id, body(updateRecipeSchema), recipes.update);
router.delete('/:recipeId', admin, id, recipes.remove);

export default router;
