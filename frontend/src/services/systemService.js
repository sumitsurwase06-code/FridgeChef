import { API_ENDPOINTS } from '../constants/appConstants';
import { apiClient } from './apiClient';

/**
 * Fetches live backend application info, health, and MongoDB readiness.
 * Never fabricates operational status if any check fails.
 */
export async function fetchSystemDiagnostics() {
  const [infoResult, healthResult, readyResult] = await Promise.allSettled([
    apiClient.get(API_ENDPOINTS.ROOT),
    apiClient.get(API_ENDPOINTS.HEALTH),
    apiClient.get(API_ENDPOINTS.READY),
  ]);

  const backendReachable =
    infoResult.status === 'fulfilled' || healthResult.status === 'fulfilled';

  const apiInfo =
    infoResult.status === 'fulfilled' ? infoResult.value.data?.data : null;

  const health =
    healthResult.status === 'fulfilled' ? healthResult.value.data?.data : null;

  let readiness = null;
  let databaseConnected = false;
  let databaseError = null;

  if (readyResult.status === 'fulfilled') {
    readiness = readyResult.value.data?.data || null;
    databaseConnected = readiness?.status === 'ready' && Boolean(readiness?.database?.connected);
  } else {
    const err = readyResult.reason;
    readiness = err?.details || null;
    databaseConnected = false;
    databaseError = err?.message || 'Database readiness check failed.';
  }

  const backendError = !backendReachable
    ? (healthResult.status === 'rejected'
        ? healthResult.reason?.message
        : infoResult.reason?.message) || 'Backend service is unavailable.'
    : null;

  return {
    backendReachable,
    databaseConnected,
    apiInfo,
    health,
    readiness,
    backendError,
    databaseError,
    checkedAt: new Date().toISOString(),
  };
}
