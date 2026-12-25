import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import FoodDiaryPage from '../pages/user/FoodDiaryPage';
import * as api from '../services/intake';
import { localDay } from '../features/nutrition/diary';

vi.mock('../layouts/AppLayout', () => ({ AppLayout: ({ children }) => children }));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it('uses local calendar dates and distinguishes missing values from zero and excess', async () => {
  expect(localDay(new Date(2026, 0, 1, 0, 1))).toBe('2026-01-01');
  const get = vi.spyOn(api, 'getDay').mockRejectedValueOnce(new Error()).mockResolvedValue({
    entries: [], totals: { caloriesKcal: 125, fatG: 0, proteinG: null },
    targets: { caloriesKcal: 100 }, remaining: { caloriesKcal: -25 },
  });
  render(<MemoryRouter initialEntries={['/?date=2028-02-29']}><FoodDiaryPage /></MemoryRouter>);
  fireEvent.click(await screen.findByText('Retry'));
  expect(await screen.findByText('25 kcal over')).toBeTruthy();
  expect(screen.getByText('0 g')).toBeTruthy();
  expect(screen.getByText(/Incomplete means/)).toBeTruthy();
  expect(get).toHaveBeenCalledWith('2028-02-29', expect.anything());
});

it('keeps label values on a failed save and omits blank fields', async () => {
  vi.spyOn(api, 'getDay').mockResolvedValue({ entries: [], totals: {}, remaining: {} });
  const save = vi.spyOn(api, 'saveEntry').mockRejectedValue(new Error());
  render(<MemoryRouter><FoodDiaryPage /></MemoryRouter>);
  fireEvent.click(await screen.findByText('Add food'));
  fireEvent.change(screen.getByLabelText('Food name'), { target: { value: 'Tea' } });
  fireEvent.change(screen.getByLabelText('Energy (kcal)'), { target: { value: '0' } });
  fireEvent.click(screen.getByText('Save meal'));
  await screen.findByRole('alert');
  expect(screen.getByLabelText('Food name').value).toBe('Tea');
  expect(save.mock.calls[0][0].perServing).toEqual({ caloriesKcal: 0 });
});
