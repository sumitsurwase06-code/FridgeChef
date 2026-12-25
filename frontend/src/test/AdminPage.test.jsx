import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import AdminPage from '../pages/AdminPage';
import { apiClient } from '../services/apiClient';

vi.mock('../layouts/AppLayout', () => ({ AppLayout: ({ children }) => children }));
vi.mock('../pages/AdminOverview', () => ({ AdminOverview: () => null }));
vi.mock('../pages/AdminUsers', () => ({ AdminUsers: () => null }));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const granted = { data: { data: { permissions: ['activity:read'] } } };
const activity = { data: { data: { events: [
  { _id: '1', actor: 'test', action: 'review-hide', outcome: 'allowed', at: new Date().toISOString() },
] } } };
const click = name => fireEvent.click(screen.getByRole('button', { name }));

async function mount() {
  vi.spyOn(apiClient, 'get').mockResolvedValue(granted);
  render(<AdminPage />);
  const input = await screen.findByLabelText('Confirm your password');
  fireEvent.change(input, { target: { value: 'test value' } });
}

it('locks activity after two minutes and clears the password immediately', async () => {
  vi.spyOn(apiClient, 'post').mockResolvedValue(activity);
  await mount();
  vi.useFakeTimers();
  await act(async () => { click('View activity'); });
  expect(screen.getByText('Review hidden')).toBeVisible();
  act(() => { vi.advanceTimersByTime(120000); });
  expect(screen.queryByText('Review hidden')).toBeNull();
  expect(screen.getByLabelText('Confirm your password')).toHaveValue('');
});

it('discards a late activity response after leaving and returning to overview', async () => {
  let resolve;
  vi.spyOn(apiClient, 'post').mockReturnValue(new Promise(done => { resolve = done; }));
  await mount();
  click('View activity');
  expect(screen.getByLabelText('Confirm your password')).toHaveValue('');
  click('User management');
  click('Overview');
  await act(async () => { resolve(activity); });
  expect(screen.queryByText('Review hidden')).toBeNull();
  expect(screen.getByLabelText('Confirm your password')).toHaveValue('');
});

it('keeps administration hidden after a failed access check and a denied retry', async () => {
  vi.spyOn(apiClient, 'get').mockRejectedValueOnce({ status: 503 }).mockRejectedValueOnce({ status: 403 });
  render(<AdminPage />);
  await screen.findByText('Retry access check');
  expect(screen.queryByRole('navigation')).toBeNull();
  click('Retry access check');
  expect(await screen.findByRole('alert')).toHaveTextContent('Administrator access required.');
  expect(screen.queryByRole('navigation')).toBeNull();
});
