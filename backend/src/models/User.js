import mongoose from 'mongoose';

export const USER_ROLES = Object.freeze({
  USER: 'user',
  ADMIN: 'admin',
});

export const USER_STATUSES = Object.freeze({
  ACTIVE: 'active',
  DISABLED: 'disabled',
});

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: [true, 'Full name is required.'],
      trim: true,
      minlength: [2, 'Full name must be at least 2 characters.'],
      maxlength: [100, 'Full name must not exceed 100 characters.'],
    },
    email: {
      type: String,
      required: [true, 'Email address is required.'],
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: [254, 'Email address must not exceed 254 characters.'],
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    sessionVersion: { type: Number, default: 0 },
    deletionRequestedAt: Date,
    deleting: Boolean,
    initialAdmin: { type: Boolean, immutable: true, select: false },
    role: {
      type: String,
      enum: Object.values(USER_ROLES),
      default: USER_ROLES.USER,
    },
    status: {
      type: String,
      enum: Object.values(USER_STATUSES),
      default: USER_STATUSES.ACTIVE,
    },
    savedRecipeIds: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Recipe' }],
      select: false,
      default: undefined,
    },
    onboardingCompleted: {
      type: Boolean,
      default: false,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = String(ret._id);
        delete ret._id;
        delete ret.__v;
        delete ret.passwordHash;
        return ret;
      },
    },
    toObject: {
      transform(_doc, ret) {
        ret.id = String(ret._id);
        delete ret._id;
        delete ret.__v;
        delete ret.passwordHash;
        return ret;
      },
    },
  }
);

userSchema.index({ createdAt: -1, _id: -1 });

// Concurrent first-run commands must never create two initial administrators.
userSchema.index({ initialAdmin: 1 }, { unique: true, partialFilterExpression: { initialAdmin: true } });

export const User = mongoose.models.User || mongoose.model('User', userSchema);
