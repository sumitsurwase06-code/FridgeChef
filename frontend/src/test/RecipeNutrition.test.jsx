import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { RecipeNutrition } from '../features/recipes/RecipeNutrition';
import * as api from '../services/recipeService';

const recipe = { id: 'example', ingredients: [{ optional: true }] };
const values = { caloriesKcal: 150, proteinG: 5, carbsG: 10, fatG: 10, sodiumMg: null, fiberG: 0 };
const data = {
  perServing: values, totals: { ...values, caloriesKcal: 300, proteinG: 10, carbsG: 20, fatG: 20 },
  ingredients: [{ name: 'Sample', weight: { grams: 200, basis: 'mass' },
    nutrients: { caloriesKcal: 300 }, perServing: { grams: 100, caloriesKcal: 150 } }],
  unavailable: ['sodiumMg'], macroPercentages: { protein: 13.3, carbs: 26.7, fat: 60 },
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it('compares servings without refetching and updates ingredient amounts', async () => {
  const get = vi.spyOn(api, 'getNutrition').mockResolvedValue(data);
  render(<RecipeNutrition recipe={recipe} servings={2} />);
  fireEvent.click(screen.getByText('Nutrition'));
  expect(await screen.findByText('Protein 13.3%')).toBeVisible();
  expect(screen.getByText('Unavailable')).toBeVisible();
  expect(screen.getByText('0 g')).toBeVisible();
  fireEvent.click(screen.getByText('Ingredient weights and calories'));
  expect(screen.getByText('Sample · 100 g')).toBeVisible();
  fireEvent.click(screen.getByText('Whole recipe'));
  expect(screen.getByText('Sample · 200 g')).toBeVisible();
  expect(get).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByLabelText('Include optional ingredients'));
  await screen.findByText('Energy');
  expect(get).toHaveBeenLastCalledWith('example', 2, false, expect.anything());
  expect(screen.getByText('Whole recipe')).toHaveAttribute('aria-pressed', 'true');
});

it('compares available values only and allows percentages above 100', async () => {
  vi.spyOn(api, 'getNutrition').mockResolvedValue({ ...data, dailyTargets: { caloriesKcal: 200, sodiumMg: 400 } });
  render(<RecipeNutrition recipe={recipe} servings={2} />);
  fireEvent.click(screen.getByText('Nutrition'));
  expect(await screen.findByText('75% of daily target')).toBeVisible();
  expect(screen.queryByText(/daily limit/)).toBeNull();
  fireEvent.click(screen.getByText('Whole recipe'));
  expect(screen.getByText('150% of daily target')).toBeVisible();
});

it('supports retry and suppresses the chart without a usable split', async () => {
  vi.spyOn(api, 'getNutrition').mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValue({ ...data, macroPercentages: null });
  render(<RecipeNutrition recipe={recipe} servings={2} />);
  fireEvent.click(screen.getByText('Nutrition'));
  fireEvent.click(await screen.findByText('Retry'));
  expect(await screen.findByText(/Macro split unavailable/)).toBeVisible();
  expect(screen.queryByRole('figure')).toBeNull();
});
