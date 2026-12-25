import { deferred } from './deferred';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import { LoginPage } from '../pages/auth/LoginPage';
import { RegisterPage } from '../pages/auth/RegisterPage';
import { ProtectedRoute } from '../routes/ProtectedRoute';
import { PublicRoute } from '../routes/PublicRoute';
import { useAuthStore } from '../store/useAuthStore';
import * as service from '../services/authService';

vi.mock('../services/authService');
const user = { id: 'one', onboardingCompleted: true, role: 'user' };

beforeEach(() => {
  useAuthStore.setState({ ...useAuthStore.getInitialState(), isInitializing: false });
  service.fetchPreferences.mockResolvedValue({ preferences: null });
});
afterEach(() => vi.resetAllMocks());

function Location() {
  const { pathname, search, hash } = useLocation();
  return <h1>{pathname + search + hash}</h1>;
}

function visit(path) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<PublicRoute />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>
        <Route element={<ProtectedRoute requireOnboarding />}>
          <Route path="/app/*" element={<Location />} />
        </Route>
        <Route element={<ProtectedRoute requireOnboardingIncomplete />}>
          <Route path="/onboarding" element={<Location />} />
        </Route>
        <Route element={<ProtectedRoute requireAdmin />}>
          <Route path="/admin" element={<Location />} />
        </Route>
      </Routes>
    </MemoryRouter>
  );
}

function fill(label, value) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function submitLogin() {
  fill('Email Address', 'member@example.com');
  fill('Password', 'Example-only-874!');
  fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));
}

it.each(['/login', '/app/pantry'])('withholds %s while restoring the session', path => {
  useAuthStore.setState({ isInitializing: true });
  visit(path);
  expect(screen.getByRole('status')).toHaveTextContent(/session/);
  expect(screen.queryByRole('heading')).toBeNull();
});

it.each([
  ['/register', true, 'user', '/app'],
  ['/login', false, 'user', '/onboarding'],
  ['/app/pantry', false, 'user', '/onboarding'],
  ['/onboarding', true, 'user', '/app'],
  ['/admin', true, 'user', '/app'],
  ['/admin', true, 'admin', '/admin'],
])('routes %s for completed=%s role=%s to %s', async (path, onboardingCompleted, role, target) => {
  useAuthStore.setState({ isAuthenticated: true, user: { ...user, onboardingCompleted, role } });
  visit(path);
  expect(await screen.findByRole('heading', { name: target })).toBeVisible();
});

it.each([
  ['/app/recipes?meal=lunch#matches', 'user', '/app/recipes?meal=lunch#matches'],
  ['/admin', 'admin', '/admin'],
  ['/admin', 'user', '/app'],
])('restores %s after %s login with delayed preferences', async (path, role, target) => {
  const preferences = deferred();
  service.loginUser.mockResolvedValue({ user: { ...user, role }, accessToken: 'new' });
  service.fetchPreferences.mockReturnValue(preferences.promise);
  visit(path);
  await screen.findByLabelText('Email Address');
  submitLogin();
  await waitFor(() => expect(service.fetchPreferences).toHaveBeenCalledOnce());
  preferences.resolve({ preferences: { defaultServings: 2 } });
  expect(await screen.findByRole('heading', { name: target })).toBeVisible();
});

it('blocks duplicate sign-in submissions and allows retry after a server error', async () => {
  const pending = deferred();
  service.loginUser.mockReturnValueOnce(pending.promise).mockResolvedValue({ user, accessToken: 'new' });
  visit('/login');
  submitLogin();
  const form = screen.getByLabelText('Password').form;
  expect(form.querySelector('[type="submit"]')).toBeDisabled();
  fireEvent.submit(form);
  expect(service.loginUser).toHaveBeenCalledOnce();
  pending.reject(new Error('Please retry.'));
  expect(await screen.findByRole('alert')).toHaveTextContent('Please retry.');
  expect(screen.getByLabelText('Email Address')).toHaveValue('member@example.com');
  fireEvent.submit(form);
  expect(await screen.findByRole('heading', { name: '/app' })).toBeVisible();
  expect(service.loginUser).toHaveBeenCalledTimes(2);
});

it('checks UTF-8 bytes, focuses the first invalid field and accepts the exact boundary', async () => {
  service.registerUser.mockResolvedValue({ user: { ...user, onboardingCompleted: false }, accessToken: 'new' });
  visit('/register');
  fill('Full Name', '  Kitchen Tester  ');
  fill('Email Address', 'member@example.com');
  const password = '🍎'.repeat(18);
  for (const value of [password + 'a', password]) {
    fill('Password', value);
    fill('Confirm Password', value);
    fireEvent.click(screen.getByRole('button', { name: 'Create Account' }));
    if (value !== password) {
      expect(screen.getByText(/must not exceed 72 bytes/)).toBeVisible();
      await waitFor(() => expect(screen.getByLabelText('Password')).toHaveFocus());
      expect(service.registerUser).not.toHaveBeenCalled();
    }
  }
  expect(service.registerUser).toHaveBeenCalledWith(expect.objectContaining({ fullName: 'Kitchen Tester', password }));
  expect(await screen.findByRole('heading', { name: '/onboarding' })).toBeVisible();
});
