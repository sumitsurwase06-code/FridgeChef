import { apiClient } from './apiClient';

const base = '/shopping-lists';

export async function transferPurchases(id, body) {
  const { data } = await apiClient.post(base + '/' + id + '/transfer', body);
  return data.data.list;
}

export async function previewShortfalls(body, signal) {
  const { data } = await apiClient.post(base + '/pantry-preview', body, { signal });
  return data.data;
}

export async function previewPlanShopping(start, days, signal) {
  const { data } = await apiClient.get(base + '/from-plan/preview', { params: { start, days }, signal });
  return data.data;
}

export async function importPlan(body) {
  const { data } = await apiClient.post(base + '/from-plan', body);
  return data.data.list;
}

export async function importRecipe(body) {
  const { data } = await apiClient.post(base + '/from-recipe', body);
  return data.data.list;
}

export async function loadShopping(id, page, signal) {
  const { data } = await apiClient.get(id ? base + '/' + id : base,
    { signal, params: id ? undefined : { page, limit: 12 } });
  return data.data;
}

export async function saveList(id, name) {
  const { data } = id ? await apiClient.patch(base + '/' + id, { name }) : await apiClient.post(base, { name });
  return data.data.list;
}

export function deleteList(id) {
  return apiClient.delete(base + '/' + id);
}

export async function saveItem(listId, itemId, fields) {
  const path = base + '/' + listId + '/items';
  const { data } = itemId ? await apiClient.patch(path + '/' + itemId, fields) : await apiClient.post(path, fields);
  return data.data.list;
}

export async function removeItems(listId, itemId) {
  const { data } = await apiClient.delete(base + '/' + listId + '/items/' + itemId);
  return data.data.list;
}
