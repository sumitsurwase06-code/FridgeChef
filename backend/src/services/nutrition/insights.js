import { Recipe } from '../../models/Recipe.js';
import { listRecommendations } from '../recipe/matchingService.js';
import { intakeTrends } from './intake.js';
import { calculateNutrition, nutrients } from './calculator.js';
import { lookupNutrition } from './nutritionService.js';

const round = n => Number(n.toFixed(3));

export function analyzeWeek({ series, targets }) {
  const today = series.at(-1).totals;
  const comparisons = nutrients.filter(key => targets?.[key] != null).map(key => {
    const logged = series.map(row => row.totals?.[key]).filter(value => value != null);
    const target = targets[key];
    return {
      key, target, remaining: today?.[key] == null ? null : round(target - today[key]),
      days: logged.length, above: logged.filter(value => value > target).length,
      below: logged.filter(value => value < target).length,
      average: logged.length ? round(logged.reduce((sum, value) => sum + value, 0) / logged.length) : null,
    };
  });
  return { comparisons, loggedToday: Boolean(today), loggedDays: series.filter(row => row.totals).length };
}

export function fitServing(perServing, comparisons) {
  const contributions = [];
  for (const { key, remaining, target } of comparisons) {
    const amount = perServing[key];
    // Avoid suggesting servings that exceed any saved target or rely on unknown values.
    if (amount == null || remaining == null || amount > Math.max(remaining, 0)) return null;
    if (key !== 'sodiumMg' && amount > 0) {
      contributions.push({ key, amount, fraction: amount / target });
    }
  }
  if (!contributions.length) return null;
  contributions.sort((a, b) => b.fraction - a.fraction);
  return { key: contributions[0].key, amount: contributions[0].amount,
    score: contributions.reduce((sum, item) => sum + item.fraction, 0) };
}

async function suggest(userId, comparisons) {
  const { recommendations } = await listRecommendations(userId, {
    page: 1, limit: 30, minMatch: 0, servings: 1,
  });
  const recipes = await Recipe.find({
    _id: { $in: recommendations.map(item => item.recipe.id) }, status: 'published',
  }).select('ingredients servings').lean();
  const byId = new Map(recipes.map(row => [String(row._id), row]));
  const names = new Set(recipes.flatMap(row => row.ingredients.map(item => item.name)));
  const rows = await lookupNutrition([...names]);
  const refs = new Map(rows.filter(row => row.ingredient)
    .map(({ ingredient }) => [ingredient.normalizedName, ingredient]));
  const picks = [];
  for (const { recipe, match, recommendation } of recommendations) {
    const source = byId.get(recipe.id);
    if (!source) continue;
    const { perServing } = calculateNutrition(source.ingredients, refs, source.servings);
    const fit = fitServing(perServing, comparisons);
    if (!fit) continue;
    picks.push({ id: recipe.id, title: recipe.title, pantry: match.matchPercentage,
      key: fit.key, amount: fit.amount, calories: perServing.caloriesKcal,
      score: fit.score + recommendation.score / 100 });
  }
  return picks.sort((a, b) => b.score - a.score).slice(0, 3);
}

export async function nutritionInsights(userId, date) {
  const summary = analyzeWeek(await intakeTrends(userId, date, 7));
  const eligible = summary.comparisons.every(item => item.remaining != null) &&
    summary.comparisons.some(item => item.key !== 'sodiumMg' && item.remaining > 0);
  return { ...summary, suggestions: eligible ? await suggest(userId, summary.comparisons) : [] };
}
