import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { KitchenOverview } from '../features/dashboard/KitchenOverview';
import PantryPage from '../pages/user/PantryPage';
import * as api from '../services/pantryService';

const empty = {
  updatedAt: '2026-12-20T08:00:00Z',
  summary: { totalItems: 0, lowStock: 0, expired: 0, expiringSoon: 0, outOfStock: 0 },
  scans: [], categories: [], locations: [], alerts: [], recent: [], waste: { days: [], totals: [] },
};
const populated = {
  ...empty,
  summary: { ...empty.summary, totalItems: 2, expiringSoon: 1 },
  alerts: [{ id: 'a', name: 'Rice', quantity: 1, unit: 'kg', storageLocation: 'pantry', daysToExpiry: 1 }],
  categories: [{ value: 'grain', count: 2 }],
  scans: [{ id: 'scan1', createdAt: empty.updatedAt, source: 'upload', status: 'review', count: 1 }],
};
const mount = () => render(<MemoryRouter><KitchenOverview firstName="Mira" /></MemoryRouter>);

beforeEach(() => {
  vi.spyOn(api, 'getDashboard').mockResolvedValue(empty);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it('shows empty states and refreshes on focus without a full reload', async () => {
  mount();
  expect(await screen.findByText('Add an ingredient to start tracking your pantry.')).toBeVisible();
  api.getDashboard.mockResolvedValue(populated);
  fireEvent.focus(window);
  expect(await screen.findByText('Expires tomorrow')).toBeVisible();
  expect(screen.getByText('Review').closest('a')).toHaveAttribute('href', '/app/scans/scan1');
  expect(screen.getByText('Grain').closest('a')).toHaveAttribute('href', '/app/pantry?category=grain');
});

it('keeps the last overview while reporting a failed refresh and allows retry', async () => {
  api.getDashboard.mockResolvedValueOnce(populated).mockRejectedValueOnce(new Error('Offline'));
  mount();
  await screen.findByText('Rice');
  fireEvent.click(screen.getByLabelText('Refresh dashboard'));
  expect(await screen.findByRole('alert')).toHaveTextContent('Offline');
  expect(screen.getByText('Rice')).toBeVisible();
  fireEvent.click(screen.getByText('Retry'));
  await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  expect(screen.queryByText('Rice')).toBeNull();
});

it('cancels pending data when the overview unmounts', () => {
  api.getDashboard.mockReturnValue(new Promise(() => {}));
  const view = mount();
  const [signal] = api.getDashboard.mock.calls[0];
  view.unmount();
  expect(signal.aborted).toBe(true);
});

it('opens the pantry filtered by expiry and ignores invalid URL values', async () => {
  vi.spyOn(api, 'listItems').mockResolvedValue({ items: [], pagination: { page: 1, total: 0, totalPages: 0 } });
  vi.spyOn(api, 'getSummary').mockResolvedValue(empty.summary);
  render(<MemoryRouter initialEntries={['/app/pantry?expiry=expiring_soon&sort=expiry&stock=bogus']}><PantryPage /></MemoryRouter>);
  await screen.findByText('No matching ingredients');
  expect(api.listItems.mock.calls[0][0]).toEqual({ expiry: 'expiring_soon', sort: 'expiry', page: 1, limit: 12 });
});
