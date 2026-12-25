import { apiClient } from './apiClient';

const path = '/nutrition/intake';

export async function getReport(date, period, signal) {
  const { data } = await apiClient.get(path + '/report', { params: { date, period }, signal });
  return data.data;
}

export async function getInsights(date, signal) {
  const { data } = await apiClient.get(path + '/insights', { params: { date }, signal });
  return data.data;
}

export async function getTrends(end, days, signal) {
  const { data } = await apiClient.get(path + '/trends', { params: { end, days }, signal });
  return data.data;
}

export async function getDay(date, signal) {
  const { data } = await apiClient.get(path, { params: { date }, signal });
  return data.data;
}

export function saveEntry(body, id) {
  return id ? apiClient.patch(path + '/' + id, body) : apiClient.post(path, body);
}

export function deleteEntry(id) {
  return apiClient.delete(path + '/' + id);
}
