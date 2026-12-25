import { setRecipePhoto } from './recipePhoto.js';
import mongoose from 'mongoose';
import { normalizeIngredientName } from '../scan/ingredientNormalizationService.js';
import { Recipe } from '../../models/Recipe.js';
import { RecipeHistory, RecipeReview } from '../../models/RecipeActivity.js';
import { User, USER_ROLES } from '../../models/User.js';
import { ERROR_CODES } from '../../constants/errorCodes.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { AppError } from '../../utils/AppError.js';

const sorts = {
  newest: { createdAt: -1, _id: -1 },
  title: { title: 1, _id: 1 },
  quickest: { totalMinutes: 1, _id: 1 },
};

function requireRecipe(recipe) {
  if (!recipe) throw new AppError('Recipe not found.', HTTP_STATUS.NOT_FOUND, ERROR_CODES.RECIPE_NOT_FOUND);
  return recipe;
}

function conflict() {
  return new AppError('Recipe changed. Reload before saving.', HTTP_STATUS.CONFLICT, ERROR_CODES.RECIPE_CONFLICT);
}

async function save(recipe) {
  try {
    return (await recipe.save()).toJSON();
  } catch (err) {
    if (err.code === 11000) {
      throw new AppError('That recipe slug is already in use.', HTTP_STATUS.CONFLICT, ERROR_CODES.RECIPE_SLUG_TAKEN);
    }
    if (err instanceof mongoose.Error.VersionError) throw conflict();
    if (err instanceof mongoose.Error.ValidationError) {
      const details = Object.values(err.errors).map(e => ({ field: e.path, message: e.message }));
      throw new AppError('Invalid recipe.', HTTP_STATUS.UNPROCESSABLE_ENTITY, ERROR_CODES.VALIDATION_ERROR, details);
    }
    throw err;
  }
}

export async function createRecipe(userId, fields, file) {
  const recipe = new Recipe({ ...fields, createdBy: userId });
  await setRecipePhoto(recipe, file);
  return save(recipe);
}

export async function updateRecipe(id, { version, removePhoto, ...fields }, file) {
  const recipe = requireRecipe(await Recipe.findById(id));
  if (version !== undefined && version !== recipe.__v) throw conflict();
  recipe.set(fields);
  if (removePhoto) {
    recipe.set('customPhoto', undefined);
    recipe.markModified('customPhoto');
    recipe.photoKey = undefined;
  }
  await setRecipePhoto(recipe, file);
  return save(recipe);
}

export async function deleteRecipe(id) {
  requireRecipe(await Recipe.findByIdAndDelete(id));
  await RecipeHistory.deleteMany({ recipeId: id });
  await RecipeReview.deleteMany({ recipeId: id });
  await User.updateMany({ savedRecipeIds: id }, { $pull: { savedRecipeIds: id } });
}

export async function setSaved(userId, recipeId, saved) {
  if (saved) requireRecipe(await Recipe.exists({ _id: recipeId, status: 'published' }));
  await User.updateOne({ _id: userId }, {
    [saved ? '$addToSet' : '$pull']: { savedRecipeIds: recipeId },
  });
  return { recipeId, saved };
}

export async function getRecipe(user, { recipeId, slug }) {
  const filter = slug ? { slug } : { _id: recipeId };
  if (user.role !== USER_ROLES.ADMIN) filter.status = 'published';
  return requireRecipe(await Recipe.findOne(filter)).toJSON();
}

export function catalogFilter({ search, maxMinutes, cuisine, difficulty, diet }) {
  const filter = {};
  if (cuisine) filter.cuisine = cuisine;
  if (difficulty) filter.difficulty = difficulty;
  if (diet) filter.diet = diet;
  if (maxMinutes) filter.totalMinutes = { $lte: maxMinutes };
  if (search) {
    const pattern = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ title: pattern }, { 'ingredients.name': pattern }, { 'ingredients.normalizedName': pattern }];
    const { normalizedName } = normalizeIngredientName(search);
    if (normalizedName && normalizedName.toLowerCase() !== search.toLowerCase()) {
      filter.$or.push({ 'ingredients.normalizedName': normalizedName });
    }
  }
  return filter;
}

export async function listRecipes(user, query) {
  const { status, page, limit, sort } = query;
  if (status === 'draft' && user.role !== USER_ROLES.ADMIN) {
    throw new AppError('Drafts require administrator access.', HTTP_STATUS.FORBIDDEN, ERROR_CODES.FORBIDDEN);
  }
  const filter = { ...catalogFilter(query), status };
  const [recipes, total] = await Promise.all([
    Recipe.find(filter).select('-ingredients -steps -createdBy').sort(sorts[sort])
      .skip((page - 1) * limit).limit(limit),
    Recipe.countDocuments(filter),
  ]);
  return { recipes: recipes.map(recipe => recipe.toJSON()), pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}
