import { apiClient } from './apiClient';

const path = '/nutrition/goals';

export async function getGoals(signal) {
  const { data } = await apiClient.get(path, { signal });
  return data.data.targets;
}

export async function saveGoals(targets) {
  const { data } = await apiClient.put(path, targets);
  return data.data.targets;
}

export async function deleteGoals() {
  await apiClient.delete(path);
}
