import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, MemoryRouter, RouterProvider } from 'react-router-dom';
import { ConnectionNotice, LoadingState, LoadError } from '../components/common/RequestState';
import { NavigationGuard } from '../routes/NavigationGuard';
import { ProfilePage } from '../pages/user/ProfilePage';
import { ShoppingEditor } from '../features/shopping/ShoppingEditor';
import { useAuthStore } from '../store/useAuthStore';

const initial = useAuthStore.getState();
afterEach(() => {
  cleanup();
  useAuthStore.setState(initial, true);
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it('announces a lost connection and clears the recovery notice', () => {
  vi.useFakeTimers();
  render(<ConnectionNotice />);
  fireEvent(window, new window.Event('offline'));
  expect(screen.getByRole('status')).toHaveTextContent(/offline/);
  fireEvent(window, new window.Event('online'));
  expect(screen.getByRole('status')).toHaveTextContent(/Back online/);
  act(() => vi.advanceTimersByTime(3600));
  expect(screen.getByRole('status')).toBeEmptyDOMElement();
});

it('offers manual recovery and retries only mounted failed reads on reconnect', () => {
  const retry = vi.fn();
  const { rerender } = render(<LoadError message="Could not load" retry={retry} />);
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  fireEvent(window, new window.Event('online'));
  expect(retry).toHaveBeenCalledTimes(2);
  rerender(<LoadError message="Not available" retry={retry} reconnect={false} />);
  fireEvent(window, new window.Event('online'));
  rerender(<LoadingState label="Loading items" />);
  expect(screen.getByRole('status')).toHaveTextContent('Loading items');
  fireEvent(window, new window.Event('online'));
  expect(retry).toHaveBeenCalledTimes(2);
});

it('guards browser back and reload until the user discards a profile draft', async () => {
  useAuthStore.setState({ isAuthenticated: true, user: { fullName: 'Test Chef' } });
  const router = createMemoryRouter([
    { path: '/', element: <p>Home</p> },
    { path: '/app/profile', element: <NavigationGuard><ProfilePage /></NavigationGuard> },
  ], { initialEntries: ['/', '/app/profile'] });
  render(<RouterProvider router={router} />);
  const name = screen.getByLabelText('Full Name');
  const unload = () => window.dispatchEvent(new window.Event('beforeunload', { cancelable: true }));
  expect(unload()).toBe(true);
  fireEvent.change(name, { target: { value: 'New Name' } });
  expect(unload()).toBe(false);
  await act(() => router.navigate(-1));
  fireEvent.click(await screen.findByText('Keep editing'));
  expect(name).toHaveValue('New Name');
  fireEvent.change(name, { target: { value: 'Test Chef' } });
  expect(unload()).toBe(true);
  fireEvent.change(name, { target: { value: 'New Name' } });
  await act(() => router.navigate(-1));
  fireEvent.click(await screen.findByText('Discard changes'));
  expect(await screen.findByText('Home')).toBeVisible();
  expect(unload()).toBe(true);
  router.dispose();
});

it('keeps an edited list open after declining discard and skips the warning after undo', () => {
  const close = vi.fn();
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
  render(<ShoppingEditor kind="list" close={close} />);
  const name = screen.getByRole('textbox');
  fireEvent.input(name, { target: { value: 'Groceries' } });
  fireEvent.click(screen.getByText('Cancel'));
  expect(close).not.toHaveBeenCalled();
  fireEvent.input(name, { target: { value: '' } });
  fireEvent.click(screen.getByText('Cancel'));
  expect(close).toHaveBeenCalledOnce();
  expect(confirm).toHaveBeenCalledOnce();
});

it('keeps failed profile edits and removes the reload warning after a successful retry', async () => {
  const updateProfile = vi.fn()
    .mockRejectedValueOnce(new Error('Save failed'))
    .mockImplementationOnce(async user => useAuthStore.setState({ user }));
  useAuthStore.setState({ isAuthenticated: true, user: { fullName: 'First Name' }, updateProfile });
  render(<MemoryRouter><ProfilePage /></MemoryRouter>);
  const input = screen.getByLabelText('Full Name');
  const save = screen.getByRole('button', { name: 'Save Profile' });
  fireEvent.change(input, { target: { value: 'Changed Name' } });
  fireEvent.click(save);
  expect(await screen.findByText('Save failed')).toBeVisible();
  expect(input).toHaveValue('Changed Name');
  expect(window.dispatchEvent(new window.Event('beforeunload', { cancelable: true }))).toBe(false);
  fireEvent.click(save);
  expect(await screen.findByText('Profile updated successfully.')).toBeVisible();
  expect(window.dispatchEvent(new window.Event('beforeunload', { cancelable: true }))).toBe(true);
});
