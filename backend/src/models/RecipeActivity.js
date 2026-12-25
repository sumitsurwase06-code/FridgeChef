import mongoose from 'mongoose';

const owner = {
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  recipeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Recipe', required: true },
};

const history = new mongoose.Schema({
  ...owner,
  viewedAt: Date,
  cookedAt: Date,
});
history.index({ userId: 1, recipeId: 1 }, { unique: true });
history.index({ recipeId: 1 });

const review = new mongoose.Schema({
  ...owner,
  hidden: { type: Boolean, default: false },
  revision: { type: Number, default: 0 },
  reports: [{ _id: false, reporter: { type: mongoose.Schema.Types.ObjectId, required: true },
    reason: { type: String, required: true }, at: { type: Date, default: Date.now } }],
  rating: { type: Number, min: 1, max: 5, required: true, validate: Number.isInteger },
  comment: { type: String, trim: true, maxlength: 1000, default: '' },
}, { timestamps: true });
review.index({ recipeId: 1, userId: 1 }, { unique: true });
review.index({ recipeId: 1, updatedAt: -1, _id: -1 });

export const RecipeHistory = mongoose.models.RecipeHistory || mongoose.model('RecipeHistory', history);
export const RecipeReview = mongoose.models.RecipeReview || mongoose.model('RecipeReview', review);
