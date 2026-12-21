import { create } from 'zustand';
import { registerAuthHandlers } from '../services/apiClient';
import * as authService from '../services/authService';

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

  clearSession: () =>
    set({
      user: null,
      preferences: null,
      accessToken: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,
    }),

  initializeAuth: async () => {
    if (initPromise) {
      return initPromise;
    }

    initPromise = (async () => {
      set({ isInitializing: true });
      try {
        const result = await authService.refreshAuthSession();
        set({
          user: result.user,
          accessToken: result.accessToken,
          isAuthenticated: true,
          error: null,
        });

        try {
          const prefResult = await authService.fetchPreferences();
          set({ preferences: prefResult.preferences });
        } catch {
          // Preferences may not exist yet for new users
        }
      } catch {
        set({
          user: null,
          preferences: null,
          accessToken: null,
          isAuthenticated: false,
        });
      } finally {
        set({ isInitializing: false });
        initPromise = null;
      }
    })();

    return initPromise;
  },

  refreshSession: async () => {
    if (refreshPromise) {
      return refreshPromise;
    }

    refreshPromise = (async () => {
      try {
        const result = await authService.refreshAuthSession();
        set({
          user: result.user,
          accessToken: result.accessToken,
          isAuthenticated: true,
        });
        return result.accessToken;
      } catch (err) {
        get().clearSession();
        throw err;
      } finally {
        refreshPromise = null;
      }
    })();

    return refreshPromise;
  },

  register: async (payload) => {
    set({ isLoading: true, error: null });
    try {
      const result = await authService.registerUser(payload);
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
      set({
        isLoading: false,
        error: err?.message || 'Unable to create your account.',
      });
      throw err;
    }
  },

  login: async (payload) => {
    set({ isLoading: true, error: null });
    try {
      const result = await authService.loginUser(payload);
      set({
        user: result.user,
        accessToken: result.accessToken,
        isAuthenticated: true,
        isLoading: false,
        error: null,
      });

      try {
        const prefResult = await authService.fetchPreferences();
        set({ preferences: prefResult.preferences });
      } catch {
        set({ preferences: null });
      }

      return result.user;
    } catch (err) {
      set({
        isLoading: false,
        error: err?.message || 'Invalid email or password.',
      });
      throw err;
    }
  },

  logout: async () => {
    set({ isLoading: true, error: null });
    try {
      await authService.logoutSession();
    } catch {
      // Clear local session regardless of network/cookie state
    } finally {
      get().clearSession();
    }
  },

  logoutAll: async () => {
    set({ isLoading: true, error: null });
    try {
      await authService.logoutAllSessions();
    } finally {
      get().clearSession();
    }
  },

  updateProfile: async (payload) => {
    set({ isLoading: true, error: null });
    try {
      const result = await authService.updateCurrentUser(payload);
      set({ user: result.user, isLoading: false });
      return result.user;
    } catch (err) {
      set({
        isLoading: false,
        error: err?.message || 'Unable to update profile.',
      });
      throw err;
    }
  },

  fetchPreferences: async () => {
    const result = await authService.fetchPreferences();
    set({ preferences: result.preferences });
    return result.preferences;
  },

  savePreferences: async (payload) => {
    set({ isLoading: true, error: null });
    try {
      const result = await authService.updatePreferences(payload);
      set({ preferences: result.preferences, isLoading: false });
      return result.preferences;
    } catch (err) {
      set({
        isLoading: false,
        error: err?.message || 'Unable to save cooking preferences.',
      });
      throw err;
    }
  },

  completeOnboarding: async (payload) => {
    set({ isLoading: true, error: null });
    try {
      const result = await authService.completeOnboarding(payload);
      set({
        user: result.user,
        preferences: result.preferences,
        isLoading: false,
        error: null,
      });
      return result;
    } catch (err) {
      set({
        isLoading: false,
        error: err?.message || 'Unable to complete onboarding.',
      });
      throw err;
    }
  },

  changePassword: async (payload) => {
    set({ isLoading: true, error: null });
    try {
      const result = await authService.changeUserPassword(payload);
      set({
        user: result.user,
        accessToken: result.accessToken,
        isAuthenticated: true,
        isLoading: false,
        error: null,
      });
      return result;
    } catch (err) {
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
  onAuthFailure: () => useAuthStore.getState().clearSession(),
});
