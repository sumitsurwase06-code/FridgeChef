import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import * as cooking from '../services/cooking';
import CookingPage from '../pages/user/CookingPage';

vi.mock('../layouts/AppLayout', () => ({ AppLayout: ({ children }) => children }));
const session = {
  id: 'abc', version: 0, step: 1, steps: ['Prepare', 'Serve'], title: 'Salad',
  servings: 2, status: 'active', elapsedSeconds: 0, allergens: [], ingredients: [],
};
const mount = () => render(<MemoryRouter initialEntries={['/app/cooking/abc']}>
  <Routes><Route path="/app/cooking/:id" element={<CookingPage />} /></Routes>
</MemoryRouter>);
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it('reloads progress after a conflicting change without advancing twice', async () => {
  vi.spyOn(cooking, 'loadCooking').mockResolvedValueOnce(session)
    .mockResolvedValueOnce({ ...session, step: 2, version: 1 });
  const change = vi.spyOn(cooking, 'changeCooking').mockRejectedValue({ status: 409 });
  mount();
  expect(await screen.findByLabelText('Previous step')).toBeDisabled();
  fireEvent.click(screen.getByText('Next step'));
  fireEvent.click(await screen.findByText('Reload session'));
  expect(await screen.findByText('Step 2 of 2')).toBeVisible();
  expect(screen.getByText('Finish')).toBeEnabled();
  expect(change).toHaveBeenCalledTimes(1);
});

it('recovers the saved step after a lost response without replaying the action', async () => {
  const read = vi.spyOn(cooking, 'loadCooking').mockResolvedValueOnce(session)
    .mockResolvedValueOnce({ ...session, version: 1, step: 2 });
  const change = vi.spyOn(cooking, 'changeCooking').mockRejectedValue({ status: 0 });
  mount();
  fireEvent.click(await screen.findByText('Next step'));
  expect(await screen.findByText('Step 2 of 2')).toBeVisible();
  expect(read).toHaveBeenLastCalledWith(session.id);
  expect(change).toHaveBeenCalledTimes(1);
});

it('keeps the guide open when a pause cannot be confirmed', async () => {
  vi.spyOn(cooking, 'loadCooking').mockResolvedValue(session);
  vi.spyOn(cooking, 'changeCooking').mockRejectedValue({ status: 503 });
  mount();
  fireEvent.click(await screen.findByText('Pause & exit'));
  expect(await screen.findByText(/Change not saved/)).toBeVisible();
  expect(screen.getByText('Next step')).toBeEnabled();
});

it('previews fractional portions and optional ingredients without logging until confirmed', async () => {
  vi.spyOn(cooking, 'loadCooking').mockResolvedValue({ ...session, status: 'completed',
    endedAt: '2031-04-01T12:00:00Z', ingredients: [{ optional: true }] });
  vi.spyOn(cooking, 'pantryReview').mockResolvedValue({ status: 'done', batches: [] });
  vi.spyOn(cooking, 'cookingNutrition').mockImplementation(async (_id, optional) => ({
    perServing: { caloriesKcal: optional ? 240 : 200 },
  }));
  const save = vi.spyOn(cooking, 'logCookedMeal').mockResolvedValue({
    date: '2031-04-01', meal: 'lunch', servings: 1.25, consumed: { caloriesKcal: 300 },
  });
  mount();
  const portion = await screen.findByLabelText('Servings eaten');
  fireEvent.change(portion, { target: { value: '3' } });
  expect(screen.getByText('Log to food diary')).toBeDisabled();
  fireEvent.change(portion, { target: { value: '1.25' } });
  expect(screen.getByText('250 kcal')).toBeVisible();
  fireEvent.click(screen.getByLabelText('Include optional ingredients'));
  expect(await screen.findByText('300 kcal')).toBeVisible();
  expect(save).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText('Meal'), { target: { value: 'lunch' } });
  fireEvent.click(screen.getByText('Log to food diary'));
  expect(await screen.findByText('Saved to food diary')).toBeVisible();
  expect(save).toHaveBeenCalledWith(session.id, expect.objectContaining({ servings: 1.25, meal: 'lunch', includeOptional: true }));
});

it('requires confirmation before cancelling a paused session', async () => {
  vi.spyOn(cooking, 'loadCooking').mockResolvedValue({ ...session, status: 'paused' });
  vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
  const change = vi.spyOn(cooking, 'changeCooking').mockResolvedValue({ ...session, status: 'cancelled' });
  mount();
  const cancel = await screen.findByText('Cancel session');
  expect(screen.queryByText('Next step')).not.toBeInTheDocument();
  fireEvent.click(cancel);
  expect(change).not.toHaveBeenCalled();
  fireEvent.click(cancel);
  expect(await screen.findByText('Session cancelled')).toBeVisible();
});
