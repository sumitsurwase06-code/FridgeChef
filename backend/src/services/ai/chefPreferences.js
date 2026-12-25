import { UserPreference } from '../../models/UserPreference.js';
import { getTargets } from '../../models/NutritionGoal.js';

export async function chefPreferences(userId) {
  const [profile, dailyTargets] = await Promise.all([
    UserPreference.findOne({ userId })
      .select('dietaryPreference allergies excludedIngredients preferredCuisines defaultServings maximumCookingTime preferHighProtein -_id')
      .lean(),
    getTargets(userId),
  ]);
  if (!profile && !dailyTargets) return null;
  return { profile, dailyTargets };
}
