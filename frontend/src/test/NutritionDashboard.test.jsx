import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { NutritionDashboard } from '../features/nutrition/NutritionDashboard';
import * as intake from '../services/intake';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const data = {
  totals: { caloriesKcal: 550, proteinG: null, sodiumMg: 110 },
  targets: { caloriesKcal: 1000, proteinG: 50, sodiumMg: 100 },
  remaining: { caloriesKcal: 450, proteinG: null, sodiumMg: -10 },
  entries: [250, 300].map(caloriesKcal => ({ meal: 'lunch', consumed: { caloriesKcal } })),
};

it('shows a personal sodium warning, weekly comparisons and recipe search links', async () => {
  vi.spyOn(intake, 'getDay').mockResolvedValue(data);
  vi.spyOn(intake, 'getInsights').mockResolvedValue({
    loggedToday: true, loggedDays: 2,
    comparisons: [
      { key: 'sodiumMg', target: 100, remaining: -10, days: 2, above: 1, average: 90 },
      { key: 'proteinG', target: 50, remaining: 20, days: 2, below: 2, average: 30 },
    ],
    suggestions: [{ id: '1', title: 'Rice & Peas', pantry: 75, key: 'proteinG', amount: 10 }],
  });
  render(<MemoryRouter><NutritionDashboard /></MemoryRouter>);
  fireEvent.click(screen.getByText('Personalized insights'));
  expect(await screen.findByRole('alert')).toHaveTextContent('10 mg above');
  expect(screen.getByText(/1 of 2 days above limit/)).toBeVisible();
  expect(screen.getByRole('link', { name: /Rice & Peas/ })).toHaveAttribute('href', '/app/recipes?search=Rice%20%26%20Peas');
});

it('includes zeros and excludes absent and incomplete days from nutrient averages', async () => {
  const series = Array.from({ length: 7 }, (_, i) => ({
    date: '2026-10-0' + (i + 1),
    totals: [null, { caloriesKcal: 0 }, { caloriesKcal: null }, { caloriesKcal: 1500, sodiumMg: 125 }][i] ?? null,
  }));
  const get = vi.spyOn(intake, 'getTrends').mockResolvedValue({ series, targets: data.targets });
  vi.spyOn(intake, 'getDay').mockResolvedValue(data);
  render(<MemoryRouter><NutritionDashboard /></MemoryRouter>);
  fireEvent.click(screen.getByText('Nutrition trends'));
  expect(await screen.findByText('750 kcal')).toBeVisible();
  fireEvent.click(screen.getByLabelText('2026-10-04 Energy 1500 kcal'));
  expect(screen.getByText('Open selected day')).toHaveAttribute('href', '/app/nutrition/diary?date=2026-10-04');
  fireEvent.change(screen.getByLabelText('Chart nutrient'), { target: { value: '5' } });
  expect(screen.getByText('125 mg')).toBeVisible();
  expect(get).toHaveBeenCalledTimes(1);
});

it('shows remaining energy, missing values and sodium excess and opens the selected diary', async () => {
  const get = vi.spyOn(intake, 'getDay').mockResolvedValue(data);
  render(<MemoryRouter><NutritionDashboard /></MemoryRouter>);
  expect(await screen.findByText('450 kcal left')).toBeVisible();
  expect(screen.getByText('10 mg over')).toBeVisible();
  expect(screen.getByText('lunch').parentElement).toHaveTextContent('550 kcal');
  expect(screen.queryByRole('progressbar', { name: 'Protein goal' })).toBeNull();
  fireEvent.click(screen.getByLabelText('Previous day'));
  await screen.findByText('450 kcal left');
  expect(get.mock.calls[1][0]).not.toBe(get.mock.calls[0][0]);
  expect(screen.getByRole('link')).toHaveAttribute('href', '/app/nutrition/diary?date=' + get.mock.calls[1][0]);
});

it('recovers from a failed load and refreshes after goals change', async () => {
  vi.spyOn(intake, 'getDay').mockRejectedValueOnce(new Error()).mockResolvedValueOnce(data)
    .mockResolvedValue({ ...data, targets: null, remaining: {} });
  const view = render(<MemoryRouter><NutritionDashboard goals={data.targets} /></MemoryRouter>);
  fireEvent.click(await screen.findByText('Retry dashboard'));
  await screen.findByText('450 kcal left');
  view.rerender(<MemoryRouter><NutritionDashboard goals={null} /></MemoryRouter>);
  await screen.findByText(/Set goals below/);
  expect(screen.queryByText('450 kcal left')).toBeNull();
});
