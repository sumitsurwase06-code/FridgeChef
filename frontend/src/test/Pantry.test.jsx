import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PantryPage from '../pages/user/PantryPage';
import { createPantryStore } from '../store/pantryStore';
import * as api from '../services/pantryService';
import { countdown } from '../features/pantry/options';

const tomato = {
  id: '1', name: 'Tomato', quantity: 2, unit: 'piece', category: 'vegetable',
  storageLocation: 'pantry', expiryDate: null, purchaseDate: null, lowStockThreshold: 3,
  stockStatus: 'low_stock', notes: '', version: 3,
};
const result = items => ({ items, pagination: { total: items.length, totalPages: 1 } });
const mount = () => render(<MemoryRouter><PantryPage /></MemoryRouter>);
const click = name => fireEvent.click(screen.getByRole('button', { name }));

beforeEach(() => {
  vi.spyOn(api, 'listItems').mockResolvedValue({ ...result([tomato]), summary: { totalItems: 1, lowStock: 1 } });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it('renders stock and switches between grid and list', async () => {
  mount();
  expect(await screen.findByText('Tomato')).toBeVisible();
  click('List view');
  expect(screen.getByRole('button', { name: 'List view' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByText('2')).toBeVisible();
});

it.each([[0, 'Expires today'], [1, 'Expires tomorrow'], [-1, 'Expired yesterday'],
  [-4, 'Expired 4 days ago'], [3, 'Expires in 3 days']])('shows a countdown for %s', (days, label) => {
  expect(countdown(days)).toBe(label);
});

it('combines stock, expiry and ordering across pages', async () => {
  mount();
  await screen.findByText('Tomato');
  for (const [label, value] of [['Stock status', 'low_stock'], ['Expiry status', 'expired'], ['Sort inventory', 'expiry']]) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }
  await waitFor(() => expect(api.listItems.mock.calls.at(-1)[0]).toMatchObject({
    page: 1, stock: 'low_stock', expiry: 'expired', sort: 'expiry',
  }));
});

it('decrements the remaining fraction without overdrawing stock', async () => {
  const batch = { ...tomato, quantity: 0.2, unit: 'kg' };
  api.listItems.mockResolvedValue(result([batch]));
  vi.spyOn(api, 'adjustStock').mockResolvedValue({});
  mount();
  await screen.findByText('Tomato');
  click('Decrease Tomato');
  await waitFor(() => expect(api.adjustStock).toHaveBeenCalledWith(batch, { action: 'decrease', quantity: 0.2 }));
});

it('opens waste history and presents totals in the original units', async () => {
  vi.spyOn(api, 'getWasteHistory').mockResolvedValue({
    totals: [{ _id: 'kg', quantity: 0.3 }], pagination: { totalPages: 1 },
    entries: [{ _id: '1', name: 'Bread', recordedAt: '2026-01-01', quantity: 0.3, unit: 'kg', reason: 'spoiled' }],
  });
  mount();
  click('Waste history');
  expect(await screen.findByText('Spoiled')).toBeVisible();
  expect(screen.getByText('0.3 kg')).toBeVisible();
});

it('sends a combined search and category filter and clears them', async () => {
  mount();
  await screen.findByText('Tomato');
  api.listItems.mockResolvedValue(result([]));
  fireEvent.change(screen.getByLabelText('Filter by category'), { target: { value: 'fruit' } });
  fireEvent.change(screen.getByLabelText('Search ingredients'), { target: { value: ' pear ' } });
  await waitFor(() => expect(api.listItems.mock.calls.at(-1)[0]).toMatchObject({
    category: 'fruit', search: 'pear', page: 1,
  }));
  expect(await screen.findByText('No matching ingredients')).toBeVisible();
  click('Clear filters');
  expect(screen.getByLabelText('Search ingredients')).toHaveValue('');
  expect(screen.getByLabelText('Filter by category')).toHaveValue('');
});

it('recovers from a failed inventory request', async () => {
  api.listItems.mockRejectedValueOnce(new Error('Connection lost'));
  mount();
  expect(await screen.findByRole('alert')).toHaveTextContent('Connection lost');
  click('Retry');
  expect(await screen.findByText('Tomato')).toBeVisible();
});

it('does not let a slower search replace newer results', async () => {
  const store = createPantryStore();
  let finish;
  api.listItems.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
  const first = store.getState().load({ search: 'rice' });
  await store.getState().load({ search: 'tomato' });
  finish(result([]));
  await first;
  expect(store.getState().items).toEqual([tomato]);
});

it('keeps the inventory available after a failed deletion', async () => {
  const store = createPantryStore();
  await store.getState().load({});
  vi.spyOn(api, 'deleteItem').mockRejectedValue(new Error('Offline'));
  await expect(store.getState().mutate('delete', tomato)).rejects.toThrow('Offline');
  expect(store.getState().items).toEqual([tomato]);
  expect(store.getState().loading).toBe(false);
});

it('requests the summary with the first page and reuses it until refresh', async () => {
  const store = createPantryStore();
  await store.getState().load({ page: 1 });
  api.listItems.mockResolvedValueOnce(result([]));
  await store.getState().load({ page: 2 });
  expect(store.getState().summary.totalItems).toBe(1);
  await store.getState().load({ page: 2 }, true);
  expect(api.listItems.mock.calls.map(([query]) => query.includeSummary)).toEqual([true, undefined, true]);
});
