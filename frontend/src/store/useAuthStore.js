import { create } from 'zustand';
import { registerAuthHandlers } from '../services/apiClient';
import * as authService from '../services/authService';

// Invalidate pending work whenever the account changes, even on a repeat login.
let sessionId = 0;
function nextSession() {
  initPromise = null;
  refreshPromise = null;
  return ++sessionId;
}

let initPromise = null;
let refreshPromise = null;

export const useAuthStore = create((set, get) => ({
  user: null,
  preferences: null,
  accessToken: null,
  isAuthenticated: false,
  isInitializing: true,
  isLoading: false,
  error: null,

  clearError: () => set({ error: null }),

  clearSession: () => {
    nextSession();
    set({
      isInitializing: false,
      user: null,
      preferences: null,
      accessToken: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,
    });
  },

  initializeAuth: async () => {
    if (initPromise) {
      return initPromise;
    }

    const session = sessionId;
    initPromise = (async () => {
      set({ isInitializing: true });
      try {
        const result = await authService.refreshAuthSession();
        if (session !== sessionId) return null;
        set({
          user: result.user,
          accessToken: result.accessToken,
          isAuthenticated: true,
          error: null,
        });

        try {
          const prefResult = await authService.fetchPreferences();
          if (session === sessionId) set({ preferences: prefResult.preferences });
        } catch {
          // Preferences may not exist yet for new users
        }
      } catch {
        if (session !== sessionId) return;
        set({
          user: null,
          preferences: null,
          accessToken: null,
          isAuthenticated: false,
        });
      } finally {
        if (session === sessionId) {
          initPromise = null;
          set({ isInitializing: false });
        }
      }
    })();

    return initPromise;
  },

  refreshSession: async () => {
    if (refreshPromise) {
      return refreshPromise;
    }

    const session = sessionId;
    refreshPromise = (async () => {
      try {
        const result = await authService.refreshAuthSession();
        if (session !== sessionId) return null;
        set({
          user: result.user,
          accessToken: result.accessToken,
          isAuthenticated: true,
        });
        return result.accessToken;
      } catch (err) {
        if (session === sessionId) get().clearSession();
        throw err;
      } finally {
        if (session === sessionId) refreshPromise = null;
      }
    })();

    return refreshPromise;
  },

  register: async (payload) => {
    const session = nextSession();
    set({ isLoading: true, error: null });
    try {
      const result = await authService.registerUser(payload);
      if (session !== sessionId) throw new Error('Session changed.');
      set({
        user: result.user,
        preferences: null,
        accessToken: result.accessToken,
        isAuthenticated: true,
        isLoading: false,
        error: null,
      });
      return result.user;
    } catch (err) {
      if (session !== sessionId) throw err;
      set({
        isLoading: false,
        error: err?.message || 'Unable to create your account.',
      });
      throw err;
    }
  },

  login: async (payload) => {
    const session = nextSession();
    set({ isLoading: true, error: null });
    try {
      const result = await authService.loginUser(payload);
      if (session !== sessionId) throw new Error('Session changed.');
      set({
        user: result.user,
        preferences: null,
        accessToken: result.accessToken,
        isAuthenticated: true,
        isLoading: false,
        error: null,
      });

      try {
        const prefResult = await authService.fetchPreferences();
        if (session === sessionId) set({ preferences: prefResult.preferences });
      } catch {
        if (session === sessionId) set({ preferences: null });
      }
      if (session !== sessionId) throw new Error('Session changed.');

      return result.user;
    } catch (err) {
      if (session !== sessionId) throw err;
      set({
        isLoading: false,
        error: err?.message || 'Invalid email or password.',
      });
      throw err;
    }
  },

  logout: async () => {
    const session = sessionId;
    set({ isLoading: true, error: null });
    try {
      await authService.logoutSession();
    } catch {
      // Clear local session regardless of network/cookie state
    } finally {
      if (session === sessionId) get().clearSession();
    }
  },

  logoutAll: async () => {
    const session = sessionId;
    set({ isLoading: true, error: null });
    try {
      await authService.logoutAllSessions();
    } finally {
      if (session === sessionId) get().clearSession();
    }
  },

  updateProfile: async (payload) => {
    const session = sessionId;
    set({ isLoading: true, error: null });
    try {
      const result = await authService.updateCurrentUser(payload);
      if (session !== sessionId) throw new Error('Session changed.');
      set({ user: result.user, isLoading: false });
      return result.user;
    } catch (err) {
      if (session !== sessionId) throw err;
      set({
        isLoading: false,
        error: err?.message || 'Unable to update profile.',
      });
      throw err;
    }
  },

  fetchPreferences: async () => {
    const session = sessionId;
    const result = await authService.fetchPreferences();
    if (session !== sessionId) return null;
    set({ preferences: result.preferences });
    return result.preferences;
  },

  savePreferences: async (payload) => {
    const session = sessionId;
    set({ isLoading: true, error: null });
    try {
      const result = await authService.updatePreferences(payload);
      if (session !== sessionId) throw new Error('Session changed.');
      set({ preferences: result.preferences, isLoading: false });
      return result.preferences;
    } catch (err) {
      if (session !== sessionId) throw err;
      set({
        isLoading: false,
        error: err?.message || 'Unable to save cooking preferences.',
      });
      throw err;
    }
  },

  completeOnboarding: async (payload) => {
    const session = sessionId;
    set({ isLoading: true, error: null });
    try {
      const result = await authService.completeOnboarding(payload);
      if (session !== sessionId) throw new Error('Session changed.');
      set({
        user: result.user,
        preferences: result.preferences,
        isLoading: false,
        error: null,
      });
      return result;
    } catch (err) {
      if (session !== sessionId) throw err;
      set({
        isLoading: false,
        error: err?.message || 'Unable to complete onboarding.',
      });
      throw err;
    }
  },

  changePassword: async (payload) => {
    const session = sessionId;
    set({ isLoading: true, error: null });
    try {
      const result = await authService.changeUserPassword(payload);
      if (session !== sessionId) throw new Error('Session changed.');
      set({
        user: result.user,
        accessToken: result.accessToken,
        isAuthenticated: true,
        isLoading: false,
        error: null,
      });
      return result;
    } catch (err) {
      if (session !== sessionId) throw err;
      set({
        isLoading: false,
        error: err?.message || 'Unable to change password.',
      });
      throw err;
    }
  },
}));

registerAuthHandlers({
  getAccessToken: () => useAuthStore.getState().accessToken,
  refreshSession: () => useAuthStore.getState().refreshSession(),
  getSessionId: () => sessionId,
});
