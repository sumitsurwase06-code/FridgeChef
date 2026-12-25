import mongoose from 'mongoose';
import { z } from 'zod';

// Input limits bound storage and display, not recommended intakes.
const limits = {
  caloriesKcal: 50000, proteinG: 5000, carbsG: 10000, fatG: 5000, fiberG: 1000, sodiumMg: 100000,
};

export const goalBody = z.strictObject(Object.fromEntries(Object.entries(limits).map(([key, max]) =>
  [key, z.number().positive().max(max).multipleOf(0.1).optional()]
))).refine(values => Object.keys(values).length > 0, 'Enter at least one target.');

const schema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  targets: Object.fromEntries(Object.entries(limits).map(([key, max]) =>
    [key, { type: Number, min: 0.1, max }])),
}, { versionKey: false });

export const NutritionGoal = mongoose.models.NutritionGoal || mongoose.model('NutritionGoal', schema);

export async function getTargets(userId) {
  const goal = await NutritionGoal.findOne({ userId }).select('targets -_id').lean();
  return goal?.targets ?? null;
}
