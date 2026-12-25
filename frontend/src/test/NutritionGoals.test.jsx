import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import NutritionPage from '../pages/user/NutritionPage';
import * as api from '../services/nutritionGoals';
import { estimateEnergy } from '../features/nutrition/energy';
import * as intake from '../services/intake';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const mount = () => {
  vi.spyOn(intake, 'getDay').mockResolvedValue({ entries: [], totals: {}, remaining: {} });
  return render(<MemoryRouter><NutritionPage /></MemoryRouter>);
};

it('uses adult maintenance equations and rejects missing and invalid inputs', () => {
  const inputs = { sex: 'female', activity: 'inactive', age: 30, height: 165, weight: 60 };
  expect(estimateEnergy(inputs)).toBe(2021);
  expect(estimateEnergy({ ...inputs, sex: 'male', height: 175, weight: 70 })).toBe(2553);
  expect(estimateEnergy({ ...inputs, age: 18 })).toBeNull();
  expect(estimateEnergy({ ...inputs, activity: '' })).toBeNull();
  expect(estimateEnergy({ ...inputs, height: NaN })).toBeNull();
});

it('only submits selected targets, never calculator inputs', async () => {
  vi.spyOn(api, 'getGoals').mockResolvedValue({ proteinG: 60 });
  const save = vi.spyOn(api, 'saveGoals').mockImplementation(async targets => targets);
  mount();
  await screen.findByText('Your targets');
  for (const [label, value] of [['Equation', 'female'], ['Activity level', 'inactive'], ['Age (years)', '30'],
    ['Height (cm)', '165'], ['Weight (kg)', '60']]) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }
  fireEvent.click(screen.getByText('Calculate estimate'));
  expect(screen.getByText('2021 kcal/day')).toBeVisible();
  fireEvent.click(screen.getByText('Use as energy goal'));
  expect(save).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Save goals'));
  await screen.findByText('Daily goals saved.');
  expect(save).toHaveBeenCalledWith({ proteinG: 60, caloriesKcal: 2021 });
});

it('allows a retry, preserves edits on failure and resets the draft', async () => {
  vi.spyOn(api, 'getGoals').mockRejectedValueOnce(new Error()).mockResolvedValue({ proteinG: 60 });
  vi.spyOn(api, 'saveGoals').mockRejectedValue(new Error());
  mount();
  fireEvent.click(await screen.findByText('Retry'));
  const protein = await screen.findByLabelText('Protein (g)');
  fireEvent.change(protein, { target: { value: '80' } });
  fireEvent.click(screen.getByText('Save goals'));
  await screen.findByText(/Could not update/);
  expect(protein).toHaveValue(80);
  fireEvent.click(screen.getByText('Reset changes'));
  expect(protein).toHaveValue(60);
});
