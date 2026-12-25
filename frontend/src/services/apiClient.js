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
  getSessionId: () => 0,
};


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
      message: status >= 500 ? 'FridgeChef is temporarily unavailable. Please try again shortly.' :
        data?.error?.message || 'We could not complete that request. Check your details and try again.',
      requestId: data?.error?.requestId || null,
      details: data?.error?.details || null,
      isNetworkError: false,
    };
  }

  if (error.code === 'ECONNABORTED') {
    return {
      status: 0,
      code: 'REQUEST_TIMEOUT',
      message: 'The request took too long. Check your connection and try again.',
      requestId: null,
      details: null,
      isNetworkError: true,
    };
  }

  return {
    status: 0,
    code: 'NETWORK_ERROR',
    message: 'We could not reach FridgeChef. Check your connection or try again shortly.',
    requestId: null,
    details: null,
    isNetworkError: true,
  };
}

apiClient.interceptors.request.use(
  (config) => {
    config._sessionId ??= authHandlers.getSessionId();
    const token = authHandlers.getAccessToken?.();
    if (token && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  undefined,
  { synchronous: true }
);

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;

    if (
      status === 401 &&
      originalRequest &&
      originalRequest._sessionId === authHandlers.getSessionId() &&
      !originalRequest._retry &&
      !isAuthBypassPath(originalRequest.url)
    ) {
      originalRequest._retry = true;

      try {
        // The store shares a single refresh within this session.
        const nextAccessToken = await authHandlers.refreshSession();
        if (nextAccessToken && originalRequest._sessionId === authHandlers.getSessionId()) {
          originalRequest.headers.Authorization = `Bearer ${nextAccessToken}`;
          return apiClient(originalRequest);
        }
      } catch {
        return Promise.reject(normalizeApiError(error));
      }
    }

    return Promise.reject(normalizeApiError(error));
  }
);

export { API_BASE_URL };
