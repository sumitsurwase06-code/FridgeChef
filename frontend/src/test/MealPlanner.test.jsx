import { afterEach, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import MealPlannerPage from '../pages/user/MealPlannerPage';
import { monday, shift, validDate } from '../features/planner/calendar';
import * as api from '../services/mealPlan';
import { PlannedNutrition } from '../features/planner/PlannedNutrition';

it('distinguishes unknowns from zero and counts one portion of each planned dish', () => {
  const entries = [1, 4].map(servings => ({ servings, recipe: { perServing: {
    caloriesKcal: 250, sodiumMg: 350, fiberG: 0, proteinG: servings === 1 ? null : 10,
  } } }));
  render(<PlannedNutrition entries={entries} targets={{ caloriesKcal: 1800, sodiumMg: 600, proteinG: 60 }} />);
  expect(screen.getByText('1300 kcal left')).toBeVisible();
  expect(screen.getByText('100 mg over')).toBeVisible();
  expect(screen.getByText('0 g')).toBeVisible();
  expect(screen.getByText('Protein').parentElement).toHaveTextContent('Unknown');
});

vi.mock('../layouts/AppLayout', () => ({ AppLayout: ({ children }) => children }));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it('uses local Monday weeks across year boundaries and leap days', () => {
  expect(monday('2027-01-03')).toBe('2026-12-28');
  expect(monday('2027-01-04')).toBe('2027-01-04');
  expect(shift('2028-02-28', 1)).toBe('2028-02-29');
  expect(validDate('2027-02-29')).toBe(false);
  expect(validDate('2028-02-29')).toBe(true);
});

it('retries the selected week and switches to the requested day without losing unavailable entries', async () => {
  const read = vi.spyOn(api, 'readPlan').mockRejectedValueOnce(new Error()).mockResolvedValue({ entries: [
    { id: 'one', recipe: null, date: '2027-01-02', meal: 'lunch', servings: 2 },
  ] });
  render(<MemoryRouter initialEntries={['/app/meal-planner?date=2027-01-03']}><MealPlannerPage /></MemoryRouter>);
  fireEvent.click(await screen.findByText('Retry'));
  expect(await screen.findByText('Unavailable recipe')).toBeVisible();
  expect(read).toHaveBeenLastCalledWith('2026-12-28', 7, expect.anything());
  fireEvent.click(screen.getByLabelText('View 2027-01-02'));
  expect(await screen.findByText('Add lunch')).toBeVisible();
  expect(read).toHaveBeenLastCalledWith('2027-01-02', 1, expect.anything());
  expect(screen.getByText('Unavailable recipe')).toBeVisible();
});
it('keeps the original dish on a duplicate and allows a second destination', async () => {
  const row = { id: 'original', recipe: { title: 'Rice' }, date: '2027-01-02', meal: 'lunch', servings: 2 };
  vi.spyOn(api, 'readPlan').mockResolvedValue({ entries: [row] });
  const save = vi.spyOn(api, 'savePlanEntry').mockRejectedValueOnce({ status: 409 })
    .mockResolvedValue({ data: { data: { entry: { ...row, meal: 'snack' } } } });
  render(<MemoryRouter initialEntries={['/app/meal-planner?view=day&date=2027-01-02']}><MealPlannerPage /></MemoryRouter>);
  const grip = await screen.findByLabelText('Move Rice for lunch on 2027-01-02');
  fireEvent.click(grip);
  fireEvent.click(screen.getByText('Move to dinner'));
  expect(await screen.findByRole('alert')).toHaveTextContent('already in this slot');
  expect(grip).toBeEnabled();
  fireEvent.click(grip);
  fireEvent.click(screen.getByText('Move to snack'));
  expect(await screen.findByLabelText('Move Rice for snack on 2027-01-02')).toBeVisible();
  expect(save).toHaveBeenLastCalledWith({ meal: 'snack' }, 'original');
  expect(screen.queryByRole('alert')).toBeNull();
});
