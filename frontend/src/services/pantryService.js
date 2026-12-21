import { apiClient } from './apiClient';

export async function getDashboard(signal) {
  const { data } = await apiClient.get('/pantry/dashboard', { signal });
  return data.data;
}

export function adjustStock(item, fields) {
  return apiClient.post('/pantry/' + item.id + '/stock', { ...fields, version: item.version });
}

export async function getWasteHistory(page, signal) {
  const { data } = await apiClient.get('/pantry/waste', { params: { page, limit: 10 }, signal });
  return data.data;
}

export async function previewScanImport(scanId) {
  const { data } = await apiClient.get('/pantry/import-scan/' + scanId);
  return data.data;
}

export async function importScan(scanId, items) {
  const { data } = await apiClient.post('/pantry/import-scan', { scanId, items }, { timeout: 45000 });
  return data.data;
}

export async function listItems(params, signal) {
  const { data } = await apiClient.get('/pantry', { params, signal });
  return data.data;
}

export async function getSummary(signal) {
  const { data } = await apiClient.get('/pantry/summary', { signal });
  return data.data;
}

export function saveItem(id, fields) {
  return id ? apiClient.patch('/pantry/' + id, fields) : apiClient.post('/pantry', fields);
}

export function deleteItem(id) {
  return apiClient.delete('/pantry/' + id);
}
