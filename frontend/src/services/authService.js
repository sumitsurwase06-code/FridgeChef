import { apiClient } from './apiClient';

export async function registerUser(payload) {
  const { data } = await apiClient.post('/auth/register', payload);
  return data.data;
}

export async function loginUser(payload) {
  const { data } = await apiClient.post('/auth/login', payload);
  return data.data;
}

export async function refreshAuthSession() {
  const { data } = await apiClient.post('/auth/refresh');
  return data.data;
}

export async function logoutSession() {
  await apiClient.post('/auth/logout');
}

export async function logoutAllSessions() {
  await apiClient.post('/auth/logout-all');
}

export async function changeUserPassword(payload) {
  const { data } = await apiClient.post('/auth/change-password', payload);
  return data.data;
}

export async function fetchCurrentUser() {
  const { data } = await apiClient.get('/me');
  return data.data;
}

export async function updateCurrentUser(payload) {
  const { data } = await apiClient.patch('/me', payload);
  return data.data;
}

export async function fetchPreferences() {
  const { data } = await apiClient.get('/preferences');
  return data.data;
}

export async function updatePreferences(payload) {
  const { data } = await apiClient.put('/preferences', payload);
  return data.data;
}

export async function completeOnboarding(payload) {
  const { data } = await apiClient.post('/onboarding/complete', payload);
  return data.data;
}
