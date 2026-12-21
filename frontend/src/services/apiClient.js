import axios from 'axios';

const defaultApi = 'http://localhost:5000/api/v1';
const configuredApi = import.meta.env.VITE_API_BASE_URL || defaultApi;
// Use Vite's same-origin proxy for the default local API only.
const API_BASE_URL =
  import.meta.env.DEV && configuredApi === defaultApi ? '/api/v1' : configuredApi;

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 8000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  },
});

let authHandlers = {
  getAccessToken: () => null,
  refreshSession: async () => null,
  onAuthFailure: () => {},
};

let activeRefreshPromise = null;

export function registerAuthHandlers(handlers) {
  authHandlers = { ...authHandlers, ...handlers };
}

function isAuthBypassPath(url = '') {
  return (
    url.includes('/auth/login') ||
    url.includes('/auth/register') ||
    url.includes('/auth/refresh') ||
    url.includes('/auth/logout')
  );
}

function normalizeApiError(error) {
  if (error.response) {
    const { status, data } = error.response;
    return {
      status,
      code: data?.error?.code || 'API_ERROR',
      message: data?.error?.message || `Request failed with status ${status}.`,
      requestId: data?.error?.requestId || null,
      details: data?.error?.details || null,
      isNetworkError: false,
    };
  }

  if (error.code === 'ECONNABORTED') {
    return {
      status: 0,
      code: 'REQUEST_TIMEOUT',
      message: 'Backend request timed out. Please verify the API server is running.',
      requestId: null,
      details: null,
      isNetworkError: true,
    };
  }

  return {
    status: 0,
    code: 'NETWORK_ERROR',
    message: 'Unable to reach the FridgeChef AI backend service.',
    requestId: null,
    details: null,
    isNetworkError: true,
  };
}

apiClient.interceptors.request.use(
  (config) => {
    const token = authHandlers.getAccessToken?.();
    if (token && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;

    if (
      status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !isAuthBypassPath(originalRequest.url)
    ) {
      originalRequest._retry = true;

      try {
        if (!activeRefreshPromise) {
          activeRefreshPromise = Promise.resolve(authHandlers.refreshSession()).finally(() => {
            activeRefreshPromise = null;
          });
        }

        const nextAccessToken = await activeRefreshPromise;
        if (nextAccessToken) {
          originalRequest.headers.Authorization = `Bearer ${nextAccessToken}`;
          return apiClient(originalRequest);
        }
      } catch {
        authHandlers.onAuthFailure?.();
        return Promise.reject(normalizeApiError(error));
      }

      authHandlers.onAuthFailure?.();
    }

    return Promise.reject(normalizeApiError(error));
  }
);

export { API_BASE_URL };
