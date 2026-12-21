import { create } from 'zustand';
import * as scanService from '../services/scanService';
import { useAuthStore } from './useAuthStore';

let historyRequest = 0;

export const useScanStore = create((set) => ({
  currentScan: null,
  scans: [],
  pagination: { page: 1, limit: 10, total: 0, totalPages: 1 },
  isScanning: false,
  isLoading: false,
  isConfirming: false,
  error: null,

  clearError: () => set({ error: null }),
  resetCurrentScan: () => set({ currentScan: null, error: null }),

  scanImage: async ({ file, source = 'upload', signal }) => {
    set({ isScanning: true, error: null });
    try {
      const scan = await scanService.uploadIngredientScan({ file, source, signal });
      set({ currentScan: scan, isScanning: false });
      return scan;
    } catch (err) {
      const message =
        err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED'
          ? 'Scan cancelled.'
          : err?.message || 'Unable to analyze ingredients. Please try again.';
      set({ isScanning: false, error: message });
      throw err;
    }
  },

  submitManualScan: async (ingredients) => {
    set({ isConfirming: true, error: null });
    try {
      const scan = await scanService.createManualScan(ingredients);
      set({ currentScan: scan, isConfirming: false });
      return scan;
    } catch (err) {
      set({
        isConfirming: false,
        error: err?.message || 'Unable to save manual ingredients.',
      });
      throw err;
    }
  },

  fetchScans: async (params = {}) => {
    const request = ++historyRequest;
    set({ isLoading: true, error: null });
    try {
      const result = await scanService.listScans(params);
      if (request !== historyRequest) return;
      set({
        scans: result.scans,
        pagination: result.pagination,
        isLoading: false,
      });
      return result;
    } catch (err) {
      if (request !== historyRequest) return;
      set({
        isLoading: false,
        error: err?.message || 'Unable to load scan history.',
      });
      throw err;
    }
  },

  fetchScanById: async (scanId, signal) => {
    set({ currentScan: null, isLoading: true, error: null });
    try {
      const scan = await scanService.getScanById(scanId, signal);
      if (signal?.aborted) return;
      set({ currentScan: scan, isLoading: false });
      return scan;
    } catch (err) {
      if (signal?.aborted) return;
      set({
        isLoading: false,
        error: err?.message || 'Unable to load scan details.',
      });
      throw err;
    }
  },

  confirmCurrentScan: async (scanId, ingredients) => {
    set({ isConfirming: true, error: null });
    try {
      const result = await scanService.confirmScan(scanId, ingredients);
      set({ currentScan: result.scan, isConfirming: false });
      return result;
    } catch (err) {
      set({
        isConfirming: false,
        error: err?.message || 'Unable to confirm ingredients.',
      });
      throw err;
    }
  },

  deleteScanById: async (scanId) => {
    await scanService.deleteScan(scanId);
    set((state) => ({
      scans: state.scans.filter((s) => s.id !== scanId),
      pagination: {
        ...state.pagination,
        total: Math.max(0, state.pagination.total - 1),
      },
    }));
  },
}));

useAuthStore.subscribe((state, previous) => {
  if (state.user?.id === previous.user?.id) return;
  historyRequest++;
  useScanStore.setState(useScanStore.getInitialState());
});
