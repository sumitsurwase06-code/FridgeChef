import { create } from 'zustand';
import { SYSTEM_STATES } from '../constants/appConstants';
import { fetchSystemDiagnostics } from '../services/systemService';

export const useSystemStore = create((set) => ({
  status: SYSTEM_STATES.IDLE,
  backendReachable: false,
  databaseConnected: false,
  apiInfo: null,
  health: null,
  readiness: null,
  backendError: null,
  databaseError: null,
  lastCheckedAt: null,

  checkSystemStatus: async () => {
    set({ status: SYSTEM_STATES.LOADING, backendError: null, databaseError: null });

    try {
      const diagnostics = await fetchSystemDiagnostics();

      let overallStatus = SYSTEM_STATES.UNAVAILABLE;
      if (diagnostics.backendReachable && diagnostics.databaseConnected) {
        overallStatus = SYSTEM_STATES.OPERATIONAL;
      } else if (diagnostics.backendReachable && !diagnostics.databaseConnected) {
        overallStatus = SYSTEM_STATES.DEGRADED;
      }

      set({
        status: overallStatus,
        backendReachable: diagnostics.backendReachable,
        databaseConnected: diagnostics.databaseConnected,
        apiInfo: diagnostics.apiInfo,
        health: diagnostics.health,
        readiness: diagnostics.readiness,
        backendError: diagnostics.backendError,
        databaseError: diagnostics.databaseError,
        lastCheckedAt: diagnostics.checkedAt,
      });
    } catch (error) {
      set({
        status: SYSTEM_STATES.UNAVAILABLE,
        backendReachable: false,
        databaseConnected: false,
        backendError: error?.message || 'Unexpected error checking system status.',
        databaseError: 'Database status could not be verified.',
        lastCheckedAt: new Date().toISOString(),
      });
    }
  },
}));
