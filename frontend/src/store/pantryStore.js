import { createStore } from 'zustand';
import * as api from '../services/pantryService';

// One store per mounted pantry. Account changes discard inventory and pending requests.
export function createPantryStore() {
  let current;
  return createStore((set, get) => ({
    items: [],
    summary: null,
    pagination: null,
    loading: true,
    error: '',
    async load(query, refresh = false) {
      current?.abort();
      current = new window.AbortController();
      const { signal } = current;
      set({ loading: true, error: '' });
      try {
        const [result, summary] = await Promise.all([
          api.listItems({ ...query, limit: 12 }, signal),
          (!refresh && get().summary) || api.getSummary(signal),
        ]);
        if (!signal.aborted) set({ ...result, summary, loading: false });
      } catch (error) {
        if (!signal.aborted) set({ loading: false, error: error.message || 'Could not load inventory.' });
      }
    },
    cancel: () => current?.abort(),
    async mutate(mode, item, fields) {
      if (mode === 'delete') await api.deleteItem(item.id);
      else if (mode === 'stock') await api.adjustStock(item, fields);
      else await api.saveItem(item?.id, item ? { ...fields, version: item.version } : fields);
      current?.abort();
      set({ summary: null, loading: true });
    },
  }));
}
