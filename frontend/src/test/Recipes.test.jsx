import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import RecipesPage from '../pages/user/RecipesPage';
import { RecipePhoto } from '../features/recipes/RecipePhoto';
import { apiClient } from '../services/apiClient';

const mount = () => render(<MemoryRouter><RecipesPage /></MemoryRouter>);
const response = data => ({ data: { data } });
const empty = { pagination: { page: 1, total: 0, totalPages: 0 } };

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it('filters saved recipes, preserves a bookmark on failure and restores a removal', async () => {
  const item = { saved: true, recipe: { id: 'r1', title: 'Dal' },
    match: { servings: 2, matchedCount: 1, requiredCount: 1, matchPercentage: 100, readyToCook: true } };
  const result = response({ saved: [item], pagination: { page: 1, total: 1, totalPages: 1 } });
  const get = vi.spyOn(apiClient, 'get').mockResolvedValueOnce(result).mockResolvedValueOnce(result)
    .mockResolvedValueOnce(response({ ...empty, saved: [] })).mockResolvedValue(result);
  vi.spyOn(apiClient, 'delete').mockRejectedValueOnce(new Error('Offline')).mockResolvedValue({});
  const put = vi.spyOn(apiClient, 'put').mockResolvedValue({});
  render(<MemoryRouter><RecipesPage savedOnly /></MemoryRouter>);
  await screen.findByText('Dal');
  fireEvent.change(screen.getByLabelText('Recipe or ingredient'), { target: { value: 'Dal' } });
  fireEvent.click(screen.getByText('Search'));
  const remove = await screen.findByLabelText('Remove Dal from saved recipes');
  expect(get).toHaveBeenLastCalledWith('/recipes/saved', expect.objectContaining({ params: { search: 'Dal', limit: 9 } }));
  fireEvent.click(remove);
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not update');
  fireEvent.click(remove);
  await screen.findByText('No recipes found');
  fireEvent.click(screen.getByText('Undo'));
  expect(await screen.findByLabelText('Remove Dal from saved recipes')).toBeVisible();
  expect(put).toHaveBeenCalledWith('/recipes/r1/saved');
});

it('keeps the catalog photo after renaming and falls back for unavailable photos', () => {
  const recipe = { title: 'Paneer', slug: 'renamed', imageKey: 'paneer-bhurji' };
  const { rerender } = render(<RecipePhoto recipe={recipe} />);
  const image = screen.getByAltText('Illustration of Paneer');
  expect(image).toHaveAttribute('loading', 'lazy');
  fireEvent.error(image);
  expect(screen.queryByRole('img')).toBeNull();
  rerender(<RecipePhoto recipe={{ slug: 'new-dish' }} />);
  expect(screen.queryByRole('img')).toBeNull();
});

it('retries failed recommendations and submits filters to the full catalog', async () => {
  const get = vi.spyOn(apiClient, 'get').mockRejectedValueOnce(new Error('Offline'))
    .mockResolvedValueOnce(response({ ...empty, recommendations: [], personalized: false }))
    .mockResolvedValue(response({ ...empty, matches: [] }));
  mount();
  fireEvent.click(await screen.findByText('Retry'));
  expect(await screen.findByText('Set your preferences')).toBeVisible();
  fireEvent.click(screen.getByText('All recipes'));
  fireEvent.change(screen.getByLabelText('Cuisine'), { target: { value: 'Indian' } });
  fireEvent.click(screen.getByLabelText('Ready to cook only'));
  fireEvent.click(screen.getByText('Search'));
  expect(await screen.findByText('No recipes found')).toBeVisible();
  expect(get).toHaveBeenLastCalledWith('/recipes/matches', expect.objectContaining({
    params: { limit: 9, cuisine: 'Indian', readyOnly: 'true' },
  }));
});

it('shows the caller’s conflict even when all pantry ingredients are present', async () => {
  // jsdom lacks native modal methods. Chrome exercises the actual dialog in the browser suite.
  const dialog = window.HTMLDialogElement.prototype;
  vi.spyOn(apiClient, 'put').mockResolvedValue({});
  dialog.showModal ??= function () { this.open = true; };
  dialog.close ??= function () { this.open = false; };
  const recipe = { id: 'abc', title: 'Toast', ingredients: [], steps: ['Toast bread.'], allergens: ['Wheat'] };
  const match = { readyToCook: true, servings: 2, matchedCount: 1, requiredCount: 1, matchPercentage: 100, missing: [] };
  vi.spyOn(apiClient, 'get').mockResolvedValueOnce(response({ ...empty, recommendations: [] }))
    .mockResolvedValueOnce(response({ ...empty, matches: [{ recipe, match }] }))
    .mockResolvedValueOnce(response({ recipe }))
    .mockResolvedValueOnce(response({ status: 'conflict', conflicts: [{ type: 'allergy', name: 'Wheat' }] }));
  mount();
  fireEvent.click(await screen.findByText('All recipes'));
  fireEvent.click(await screen.findByText('View recipe'));
  expect(await screen.findByText('Conflicts with your preferences')).toBeVisible();
  expect(screen.getByText('allergy · Wheat')).toBeVisible();
});
