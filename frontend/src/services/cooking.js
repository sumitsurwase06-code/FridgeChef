import { apiClient } from './apiClient';

const base = '/cooking-sessions';

export async function cookingNutrition(id, includeOptional, signal) {
  const { data } = await apiClient.get(base + '/' + id + '/nutrition', { params: { includeOptional }, signal });
  return data.data;
}

export async function logCookedMeal(id, body) {
  const { data } = await apiClient.post(base + '/' + id + '/nutrition', body);
  return data.data.entry;
}

export async function pantryReview(id, signal) {
  const { data } = await apiClient.get(base + '/' + id + '/consumption', { signal });
  return data.data.consumption;
}

export async function confirmConsumption(id, body) {
  const { data } = await apiClient.post(base + '/' + id + '/consumption', body);
  return data.data.consumption;
}

export async function startCooking(recipeId, servings) {
  const { data } = await apiClient.post(base, { recipeId, servings });
  return data.data.session;
}

export async function loadSubstitutions(id, signal) {
  const { data } = await apiClient.get(base + '/' + id + '/substitutions', { signal });
  return data.data.suggestions;
}

export async function loadCooking(id, signal) {
  const { data } = await apiClient.get(base + '/' + (id || 'current'), { signal });
  return snapshot(data.data.session);
}

function snapshot(session) {
  return session && { ...session, receivedAt: Date.now() };
}

export async function changeCooking({ id, version }, action, fields = {}) {
  const { data } = await apiClient.patch(base + '/' + id, { ...fields, version, action });
  return snapshot(data.data.session);
}

export async function startChefCooking(source) {
  const { data } = await apiClient.post(base, source);
  return data.data.session;
}

export async function chefHistory(page, signal) {
  return (await apiClient.get(base + '/chef-history', { params: { page }, signal })).data.data;
}
