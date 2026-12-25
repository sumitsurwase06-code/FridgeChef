import { apiClient } from './apiClient';

export async function uploadIngredientScan({ file, source = 'upload', signal }) {
  const formData = new globalThis.FormData();
  formData.append('image', file);
  formData.append('source', source);

  const { data } = await apiClient.post('/scans', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
    timeout: 35000,
    signal,
  });

  return data.data.scan;
}

export async function createManualScan(ingredients) {
  const { data } = await apiClient.post('/scans/manual', { ingredients });
  return data.data.scan;
}

export async function listScans({ page = 1, limit = 10, status } = {}) {
  const params = { page, limit, view: 'summary' };
  if (status) {
    params.status = status;
  }
  const { data } = await apiClient.get('/scans', { params });
  return data.data;
}

export async function getScanById(scanId, signal) {
  const { data } = await apiClient.get(`/scans/${scanId}`, { signal });
  return data.data.scan;
}

export async function confirmScan(scanId, ingredients) {
  const { data } = await apiClient.post(`/scans/${scanId}/confirm`, {
    ingredients,
  });
  return data.data;
}

export async function deleteScan(scanId) {
  await apiClient.delete(`/scans/${scanId}`);
}
