import { deferred } from './deferred';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useAuthStore } from '../store/useAuthStore';
import * as service from '../services/authService';
import { apiClient } from '../services/apiClient';

vi.mock('../services/authService');
const session = { user: { id: 'first' }, accessToken: 'old' };
const state = useAuthStore.getState;
const adapter = apiClient.defaults.adapter;

beforeEach(() => {
  useAuthStore.setState({ ...useAuthStore.getInitialState(), ...session, isAuthenticated: true, isInitializing: false });
});

afterEach(() => {
  apiClient.defaults.adapter = adapter;
  state().clearSession();
  vi.resetAllMocks();
});

it('shares startup work and allows accounts without preferences', async () => {
  service.refreshAuthSession.mockResolvedValue(session);
  service.fetchPreferences.mockRejectedValue(new Error('Unavailable'));
  await Promise.all([state().initializeAuth(), state().initializeAuth()]);
  expect(service.refreshAuthSession).toHaveBeenCalledOnce();
  expect(service.fetchPreferences).toHaveBeenCalledOnce();
  expect(state()).toMatchObject({ ...session, isInitializing: false, preferences: null });
});

it.each(['initializeAuth', 'refreshSession'])('ignores a late %s after local sign-out', async action => {
  const pending = deferred();
  service.refreshAuthSession.mockReturnValue(pending.promise);
  const result = state()[action]();
  state().clearSession();
  pending.resolve(session);
  await result;
  expect(state()).toMatchObject({ user: null, accessToken: null, isAuthenticated: false, isInitializing: false });
  expect(service.fetchPreferences).not.toHaveBeenCalled();
});

it('keeps late preference reads out of the next account', async () => {
  const pending = deferred();
  service.fetchPreferences.mockReturnValueOnce(pending.promise);
  const result = state().fetchPreferences();
  state().clearSession();
  service.loginUser.mockResolvedValue({ user: { id: 'second' }, accessToken: 'second' });
  service.fetchPreferences.mockResolvedValue({ preferences: { defaultServings: 4 } });
  await state().login({});
  pending.resolve({ preferences: { defaultServings: 1 } });
  await result;
  expect(state().preferences).toEqual({ defaultServings: 4 });
});

it('clears local state even when logout cannot reach the server', async () => {
  service.logoutSession.mockRejectedValue(new Error('Offline'));
  await state().logout();
  expect(state()).toMatchObject({ user: null, accessToken: null, isAuthenticated: false, isLoading: false });
});

it.each(['logout', 'logoutAll'])('a late %s completion cannot clear a new session', async action => {
  const pending = deferred();
  const logout = action === 'logout' ? service.logoutSession : service.logoutAllSessions;
  logout.mockReturnValue(pending.promise);
  const result = state()[action]();
  state().clearSession();
  service.loginUser.mockResolvedValue({ user: { id: 'second' }, accessToken: 'second' });
  await state().login({});
  pending.resolve();
  await result;
  expect(state().accessToken).toBe('second');
});

it('rejects an expired session once when the shared refresh fails', async () => {
  service.refreshAuthSession.mockRejectedValue(new Error('Expired'));
  const send = vi.fn(async config => { throw { config, response: { status: 401 } }; });
  apiClient.defaults.adapter = send;
  await expect(apiClient.get('/me')).rejects.toMatchObject({ status: 401 });
  expect(send).toHaveBeenCalledOnce();
  expect(state()).toMatchObject({ user: null, accessToken: null, isAuthenticated: false });
});

it('shares one refresh across concurrent requests and retries with the new token', async () => {
  const pending = deferred();
  service.refreshAuthSession.mockReturnValue(pending.promise);
  const send = vi.fn(async config => {
    if (config.headers.Authorization === 'Bearer old') throw { config, response: { status: 401 } };
    return { data: config.headers.Authorization, status: 200, config };
  });
  apiClient.defaults.adapter = send;
  const requests = Promise.all([apiClient.get('/me'), apiClient.get('/pantry')]);
  await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(2));
  pending.resolve({ ...session, accessToken: 'renewed' });
  expect((await requests).map(res => res.data)).toEqual(['Bearer renewed', 'Bearer renewed']);
  expect(send).toHaveBeenCalledTimes(4);
  expect(service.refreshAuthSession).toHaveBeenCalledOnce();
});

it('does not retry a previous account’s request after a new login', async () => {
  const pending = deferred();
  const send = vi.fn(async config => {
    await pending.promise;
    throw { config, response: { status: 401 } };
  });
  apiClient.defaults.adapter = send;
  const request = apiClient.get('/me');
  await vi.waitFor(() => expect(send).toHaveBeenCalledOnce());
  state().clearSession();
  service.loginUser.mockResolvedValue({ user: { id: 'second' }, accessToken: 'second' });
  await state().login({});
  pending.resolve();
  await expect(request).rejects.toMatchObject({ status: 401 });
  expect(service.refreshAuthSession).not.toHaveBeenCalled();
  expect(state().accessToken).toBe('second');
});

it.each([
  [{ code: 'ECONNABORTED' }, 'REQUEST_TIMEOUT', true],
  [{}, 'NETWORK_ERROR', true],
  [{ response: { status: 503, data: { error: { message: 'internal detail' } } } }, 'API_ERROR', false],
])('normalizes %o without exposing internal errors', async (failure, code, isNetworkError) => {
  apiClient.defaults.adapter = async () => { throw failure; };
  await expect(apiClient.get('/me')).rejects.toMatchObject({
    code, isNetworkError, message: expect.not.stringContaining('internal detail'),
  });
});
