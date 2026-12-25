import { restrictionCheck } from '../recipe/restrictions.js';
import { PantryItem } from '../../models/PantryItem.js';
import { expiryWindow } from '../pantry/pantryService.js';

const limit = 50;

export async function chefPantry(userId, profile) {
  const { today } = expiryWindow();
  const stock = { userId, archivedAt: null, quantity: { $gt: 0 } };
  const fields = 'name category quantity unit expiryDate -_id';
  const batches = await PantryItem.find({ ...stock, expiryDate: { $gte: today } })
    .select(fields).sort({ expiryDate: 1, _id: 1 }).limit(limit + 1).lean();
  if (batches.length <= limit) {
    const undated = await PantryItem.find({ ...stock, expiryDate: null })
      .select(fields).sort({ _id: 1 }).limit(limit + 1 - batches.length).lean();
    batches.push(...undated);
  }
  const check = restrictionCheck(profile);
  const eligible = batches.slice(0, limit).filter(item => !profile || check({
    diet: profile.dietaryPreference, allergens: [], ingredients: [item],
  }).status !== 'conflict');
  return {
    partial: batches.length > limit,
    items: eligible.map(({ name, quantity, unit, expiryDate }) =>
      ({ name, quantity, unit, expiryDate: expiryDate?.toISOString().slice(0, 10) ?? null })),
  };
}
