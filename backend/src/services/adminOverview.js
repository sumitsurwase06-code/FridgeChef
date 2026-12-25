import { User } from '../models/User.js';
import { Recipe } from '../models/Recipe.js';
import { IngredientScan } from '../models/IngredientScan.js';
import { IngredientNutrition } from '../models/IngredientNutrition.js';
import { PantryItem } from '../models/PantryItem.js';
import { SavedChefRecipe } from '../models/ChefConversation.js';
import { CookingSession } from '../models/CookingSession.js';
import { getDatabaseStatus } from '../config/database.js';
import { getGeminiConfig } from './ai/geminiClient.js';
import { runtime } from './runtimeMetrics.js';

const day = 86400000;
async function byStatus(Model) {
  const rows = await Model.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]);
  return { ...Object.fromEntries(rows.map(row => [row._id, row.count])),
    total: rows.reduce((total, row) => total + row.count, 0) };
}

export async function adminOverview(now = new Date()) {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 29));
  const [accounts, recentLogins, signups, recipes, savedAI, ingredients, batches, scans, cooking] = await Promise.all([
    byStatus(User),
    User.countDocuments({ lastLoginAt: { $gte: new Date(now.getTime() - 7 * day), $lte: now } }),
    User.aggregate([
      { $match: { createdAt: { $gte: start, $lte: now } } },
      { $group: { _id: { $dateToString: { date: '$createdAt', format: '%Y-%m-%d', timezone: 'UTC' } }, count: { $sum: 1 } } },
    ]),
    byStatus(Recipe), SavedChefRecipe.countDocuments(), IngredientNutrition.countDocuments(),
    PantryItem.countDocuments({ archivedAt: null, quantity: { $gt: 0 } }),
    IngredientScan.countDocuments(), byStatus(CookingSession),
  ]);
  const totals = new Map(signups.map(row => [row._id, row.count]));
  const registrations = Array.from({ length: 30 }, (_, i) => {
    const date = new Date(start.getTime() + i * day).toISOString().slice(0, 10);
    return { date, count: totals.get(date) ?? 0 };
  });
  return {
    generatedAt: now, accounts, recentLogins, registrations, recipes, savedAI, ingredients, batches, scans, cooking,
    health: { database: getDatabaseStatus().connected, geminiConfigured: Boolean(getGeminiConfig().apiKey) },
    runtime: runtime.snapshot(),
  };
}
