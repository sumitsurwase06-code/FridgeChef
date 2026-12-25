import { apiClient } from './apiClient';

async function get(path, signal, params) {
  const { data } = await apiClient.get('/recipes/' + path, { signal, params });
  return data.data;
}

export async function setBookmark(id, saved) {
  const path = '/recipes/' + id + '/saved';
  if (saved) await apiClient.put(path);
  else await apiClient.delete(path);
}

export async function discover(mode, params, signal) {
  if (mode === 'viewed' || mode === 'cooked') {
    params = { ...params, event: mode };
    mode = 'history';
  }
  const data = await get(mode, signal, { ...params, limit: 9 });
  return { items: data[mode], pagination: data.pagination, personalized: data.personalized };
}

export function recordActivity(id, event) {
  return apiClient.put('/recipes/' + id + '/history', { event });
}

export function clearHistory() {
  return apiClient.delete('/recipes/history');
}

export function getReviews(id, page, signal) {
  return get(id + '/reviews', signal, { page });
}

export async function changeReview(id, fields) {
  const path = '/recipes/' + id + '/reviews/me';
  const response = fields ? await apiClient.put(path, fields) : await apiClient.delete(path);
  return response.data.data;
}

export function getNutrition(id, servings, includeOptional, signal) {
  return get(id + '/nutrition', signal, { servings, includeOptional });
}

export async function servingMatch(id, servings, signal) {
  const { match } = await get(id + '/match', signal, { servings });
  return match;
}

export async function recipeDetails(id, signal) {
  const [{ recipe }, compatibility] = await Promise.all([
    get(id, signal), get(id + '/compatibility', signal),
  ]);
  return { recipe, compatibility };
}

export const reportReasons = { spam: 'Spam', abuse: 'Abuse or harassment', unsafe: 'Unsafe advice', privacy: 'Personal information', other: 'Other' };

export function reportReview(id, row, reason) {
  return apiClient.post('/recipes/' + id + '/reviews/' + row.id + '/report', { reason, updatedAt: row.updatedAt });
}
