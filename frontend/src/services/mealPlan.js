import { apiClient } from './apiClient';

const path = '/meal-plans';

export async function readPlanHistory(page, date, signal) {
  const { data } = await apiClient.get(path + '/history', { params: { page, date: date || undefined }, signal });
  return data.data;
}

export function clearPlanHistory() {
  return apiClient.delete(path + '/history');
}

export function replaceMeal(body) {
  return apiClient.post(path + '/replace', body, { timeout: 30000 });
}

export async function previewPlan(options) {
  const { data } = await apiClient.post(path + '/preview', options, { timeout: 130000 });
  return data.data;
}

export async function applyPlan(entries, pantryWindow) {
  const { data } = await apiClient.post(path + '/apply', { entries, pantryWindow });
  return data.data;
}

export async function readPlan(start, days, signal) {
  const { data } = await apiClient.get(path, { params: { start, days }, signal });
  return data.data;
}

export function savePlanEntry(body, id) {
  return id ? apiClient.patch(path + '/' + id, body) : apiClient.post(path, body);
}

export function removePlanEntry(id) {
  return apiClient.delete(path + '/' + id);
}
