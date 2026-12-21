import mongoose from 'mongoose';

export const DIETARY_PREFERENCES = Object.freeze([
  'vegetarian',
  'vegan',
  'omnivore',
  'other',
]);

export const COOKING_EXPERIENCES = Object.freeze([
  'beginner',
  'intermediate',
  'advanced',
]);

export const CUISINE_OPTIONS = Object.freeze([
  'Maharashtrian',
  'Punjabi',
  'Gujarati',
  'South Indian',
  'Indian',
  'Italian',
  'Chinese',
  'Mexican',
  'Continental',
  'Other',
]);

const userPreferenceSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    dietaryPreference: {
      type: String,
      enum: DIETARY_PREFERENCES,
      default: 'omnivore',
    },
    preferredCuisines: {
      type: [String],
      default: [],
    },
    allergies: {
      type: [String],
      default: [],
    },
    excludedIngredients: {
      type: [String],
      default: [],
    },
    defaultServings: {
      type: Number,
      min: 1,
      max: 20,
      default: 2,
    },
    maximumCookingTime: {
      type: Number,
      min: 5,
      max: 300,
      default: 45,
    },
    cookingExperience: {
      type: String,
      enum: COOKING_EXPERIENCES,
      default: 'beginner',
    },
    preferHighProtein: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = String(ret._id);
        ret.userId = String(ret.userId);
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

export const UserPreference =
  mongoose.models.UserPreference ||
  mongoose.model('UserPreference', userPreferenceSchema);
