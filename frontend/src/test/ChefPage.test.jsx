import { SavedChefRecipes } from '../features/recipes/ChefRecipe';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import ChefPage from '../pages/user/ChefPage';
import { apiClient } from '../services/apiClient';
import { askChef } from '../services/chef';

const navigate = vi.hoisted(() => vi.fn());
vi.mock('react-router-dom', () => ({ useNavigate: () => navigate }));
vi.mock('../layouts/AppLayout', () => ({ AppLayout: ({ children }) => children }));
vi.mock('../store/useAuthStore', () => ({ useAuthStore: () => 'test' }));
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
const response = reply => ({ data: { data: { reply } } });

it('sends only the four latest successful exchanges', async () => {
  const post = vi.spyOn(apiClient, 'post').mockResolvedValue(response('Done'));
  const history = Array.from({ length: 7 }, (_, i) => ({ message: String(i), reply: 'OK' }));
  await askChef('Now?', history);
  expect(post).toHaveBeenCalledWith('/chef/chat', { message: 'Now?', history: history.slice(-4) }, expect.anything());
});

it('keeps starter prompts editable, restores failed drafts and renders replies as text', async () => {
  const post = vi.spyOn(apiClient, 'post').mockRejectedValueOnce({ status: 429 })
    .mockResolvedValue({ data: { data: { conversation: { id: '1', turns: [{ message: 'Soup?', reply: '<b>Soup</b>' }] } } } });
  render(<ChefPage />);
  fireEvent.click(screen.getByText('Quick dinner'));
  const input = screen.getByLabelText('Message AI Chef');
  expect(input.value).toContain('20 minutes');
  expect(post).not.toHaveBeenCalled();
  fireEvent.change(input, { target: { value: 'Soup?' } });
  fireEvent.click(screen.getByLabelText('Send message'));
  expect(await screen.findByRole('alert')).toHaveTextContent('busy');
  expect(input.value).toBe('Soup?');
  fireEvent.click(screen.getByLabelText('Retry message'));
  expect(await screen.findByText('<b>Soup</b>')).toBeVisible();
  expect(post.mock.lastCall[1]).toEqual({ message: 'Soup?' });
});

it('aborts a pending request and restores the question', () => {
  const post = vi.spyOn(apiClient, 'post').mockReturnValue(new Promise(() => {}));
  render(<ChefPage />);
  const input = screen.getByLabelText('Message AI Chef');
  fireEvent.change(input, { target: { value: 'Rice?' } });
  fireEvent.click(screen.getByLabelText('Send message'));
  fireEvent.click(screen.getByLabelText('Stop response'));
  expect(post.mock.calls[0][2].signal.aborted).toBe(true);
  expect(input.value).toBe('Rice?');
});

it('reopens a saved chat and continues from the stored version', async () => {
  const chat = { id: 'abc', title: 'Lunch', version: 2, turns: [{ message: 'Soup?', reply: 'Try lentils.' }] };
  vi.spyOn(apiClient, 'get')
    .mockResolvedValueOnce({ data: { data: { conversations: [chat] } } })
    .mockResolvedValueOnce({ data: { data: { conversation: chat } } });
  const post = vi.spyOn(apiClient, 'post').mockReturnValue(new Promise(() => {}));
  render(<ChefPage />);
  fireEvent.click(screen.getByText('History'));
  fireEvent.click(await screen.findByText('Lunch'));
  expect(await screen.findByText('Try lentils.')).toBeVisible();
  fireEvent.change(screen.getByLabelText('Message AI Chef'), { target: { value: 'How much?' } });
  fireEvent.click(screen.getByLabelText('Send message'));
  expect(post.mock.lastCall[1]).toEqual({ message: 'How much?', id: 'abc', version: 2 });
});

it('shares pantry only for the selected question', async () => {
  const post = vi.spyOn(apiClient, 'post').mockResolvedValue({
    data: { data: { conversation: { id: '1', version: 0, turns: [{ message: 'Recipe?', reply: 'Carrot soup' }] } } },
  });
  render(<ChefPage />);
  const toggle = screen.getByLabelText('Use my pantry');
  expect(toggle).not.toBeChecked();
  fireEvent.click(screen.getByText('Cook from pantry'));
  expect(toggle).toBeChecked();
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(screen.getByLabelText('Send message'));
  expect(await screen.findByText('Carrot soup')).toBeVisible();
  expect(post.mock.lastCall[1].usePantry).toBe(true);
  expect(toggle).not.toBeChecked();
});

it('keeps the draft editable when no usable stock exists', async () => {
  vi.spyOn(apiClient, 'post').mockRejectedValue({ status: 400, code: 'PANTRY_EMPTY' });
  render(<ChefPage />);
  fireEvent.click(screen.getByText('Cook from pantry'));
  fireEvent.click(screen.getByLabelText('Send message'));
  expect(await screen.findByRole('alert')).toHaveTextContent('No available pantry items');
  expect(screen.getByLabelText('Message AI Chef').value).toContain('my pantry');
});

it('shares preferences only on request and retains the selection for retries', async () => {
  const post = vi.spyOn(apiClient, 'post').mockRejectedValueOnce({ code: 'PREFERENCES_EMPTY' })
    .mockResolvedValue({ data: { data: { conversation: { id: '1', turns: [{ message: 'Meal?', reply: 'Dal' }] } } } });
  render(<ChefPage />);
  const toggle = screen.getByLabelText('Use my preferences');
  expect(toggle).not.toBeChecked();
  fireEvent.click(toggle);
  fireEvent.change(screen.getByLabelText('Message AI Chef'), { target: { value: 'Meal?' } });
  fireEvent.click(screen.getByLabelText('Send message'));
  expect(await screen.findByRole('alert')).toHaveTextContent('Save your food preferences');
  expect(toggle).toBeChecked();
  expect(post.mock.lastCall[1]).toEqual({ message: 'Meal?', usePreferences: true });
  fireEvent.click(screen.getByLabelText('Use my pantry'));
  fireEvent.click(screen.getByLabelText('Send message'));
  expect(await screen.findByText('Dal')).toBeVisible();
  expect(post.mock.lastCall[1]).toEqual({ message: 'Meal?', usePreferences: true, usePantry: true });
  expect(toggle).not.toBeChecked();
});

it('generates a recipe card, saves the source turn and reopens it in the collection', async () => {
  const recipe = { title: 'Carrot salad', minutes: 10, servings: 2,
    ingredients: [{ name: 'Carrot', amount: '2' }], steps: ['Grate carrots.'],
    perServing: { caloriesKcal: 40, carbsG: 9, proteinG: 1, fatG: 0 }, notes: 'Serve fresh.' };
  const post = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({ data: { data: {
    conversation: { id: 'abc', turns: [{ message: 'Salad?', reply: 'Salad', recipe }] },
  } } }).mockResolvedValueOnce({});
  const view = render(<ChefPage />);
  fireEvent.click(screen.getByLabelText('Generate recipe'));
  fireEvent.change(screen.getByLabelText('Message AI Chef'), { target: { value: 'Salad?' } });
  fireEvent.click(screen.getByLabelText('Send message'));
  expect(await screen.findByText('Grate carrots.')).toBeVisible();
  expect(post.mock.calls[0][1]).toEqual({ message: 'Salad?', generateRecipe: true });
  fireEvent.click(screen.getByText('Save recipe'));
  expect(await screen.findByText('Saved to AI Chef recipes')).toBeDisabled();
  expect(post.mock.lastCall).toEqual(['/chef/recipes', { chatId: 'abc', index: 0 }]);
  post.mockRejectedValueOnce({ status: 422 });
  fireEvent.click(screen.getByText('Start cooking'));
  expect(await screen.findByRole('alert')).toHaveTextContent('saved food restrictions');
  expect(post.mock.lastCall).toEqual(['/cooking-sessions', { chatId: 'abc', index: 0 }]);
  view.unmount();
  vi.spyOn(apiClient, 'get').mockResolvedValue({ data: { data: { items: [{ id: 'r', recipe }] } } });
  render(<SavedChefRecipes />);
  fireEvent.click(await screen.findByText(/Carrot salad.*10 min/));
  expect(screen.getByText('Grate carrots.')).toBeVisible();
  post.mockResolvedValueOnce({ data: { data: { session: { id: 'session1' } } } });
  fireEvent.click(screen.getByText('Start cooking'));
  await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith('/app/cooking/session1'));
  expect(post.mock.lastCall).toEqual(['/cooking-sessions', { savedRecipeId: 'r' }]);
});

it('edits, rates and regenerates a selected answer with language and no implicit pantry access', async () => {
  const turn = { message: 'Dinner?', reply: 'Rice' };
  const chat = { id: 'abc', version: 0, turns: [turn] };
  const post = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({ data: { data: { conversation: chat } } })
    .mockResolvedValueOnce({ data: { data: { conversation: { ...chat, turns: [turn, { ...turn, reply: 'Dal' }] } } } });
  const patch = vi.spyOn(apiClient, 'patch').mockResolvedValue({});
  render(<ChefPage />);
  const input = screen.getByLabelText('Message AI Chef');
  fireEvent.change(input, { target: { value: 'Dinner?' } });
  fireEvent.click(screen.getByLabelText('Send message'));
  fireEvent.click(await screen.findByLabelText('Helpful'));
  await vi.waitFor(() => expect(screen.getByLabelText('Helpful')).toHaveAttribute('aria-pressed', 'true'));
  expect(patch).toHaveBeenCalledWith('/chef/conversations/abc/feedback', { index: 0, feedback: 'up' });
  fireEvent.click(screen.getByText('Edit & resend'));
  expect(input.value).toBe('Dinner?');
  fireEvent.change(input, { target: { value: '' } });
  fireEvent.change(screen.getByLabelText('Reply language'), { target: { value: 'Hindi' } });
  fireEvent.click(screen.getByText('Regenerate'));
  expect(await screen.findByText('Dal')).toBeVisible();
  expect(screen.getByText('Rice')).toBeVisible();
  expect(post.mock.lastCall[1]).toEqual({ message: 'Dinner?', id: 'abc', version: 0, replyTo: 0, language: 'Hindi', regenerate: true });
});

it('dictates an editable draft without sending', async () => {
  let recognition;
  vi.stubGlobal('SpeechRecognition', class {
    start() { recognition = this; }
    abort() {}
  });
  try {
    const post = vi.spyOn(apiClient, 'post');
    const view = render(<ChefPage />);
    fireEvent.click(screen.getByLabelText('Dictate question'));
    fireEvent.click(screen.getByLabelText('Message AI Chef'));
    const { act } = await import('@testing-library/react');
      act(() => recognition.onresult({ results: [[{ transcript: 'Make soup' }]] }));
      expect(screen.getByLabelText('Message AI Chef').value).toBe('Make soup');
      expect(post).not.toHaveBeenCalled();
      view.unmount();
  } finally { vi.unstubAllGlobals(); }
});
