import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from '../App';
import * as authService from '../services/authService';
import * as pantryService from '../services/pantryService';
import * as systemService from '../services/systemService';
import { useAuthStore } from '../store/useAuthStore';

describe('FridgeChef AI Frontend (Phase 3)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(pantryService, 'getDashboard').mockRejectedValue(new Error('Dashboard offline'));
    useAuthStore.getState().clearSession();
    useAuthStore.setState({ isInitializing: false });
    vi.spyOn(authService, 'refreshAuthSession').mockRejectedValue(
      new Error('No active session')
    );
    window.history.pushState({}, '', '/');
  });

  it('renders complete landing page, navbar links, hero CTAs, and recipe previews', async () => {
    render(<App />);

    expect(screen.getByText(/Cook Beyond Limits/i)).toBeInTheDocument();
    expect(screen.getByText(/Your ingredients\. Endless possibilities\./i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Discover Recipes/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /How It Works/i })).toBeInTheDocument();

    expect(screen.getByText(/From Fridge to Feast/i)).toBeInTheDocument();
    expect(screen.getByText('Paneer Bhurji')).toBeInTheDocument();
    expect(screen.getByText('Masala Omelette')).toBeInTheDocument();
    expect(screen.getByText('Garlic Butter Rice')).toBeInTheDocument();
  });

  it('toggles accessible mobile navigation menu', async () => {
    render(<App />);

    const toggle = await screen.findByRole('button', { name: /Open navigation menu/i });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(toggle);
    expect(screen.getByRole('button', { name: /Close navigation menu/i })).toHaveAttribute(
      'aria-expanded',
      'true'
    );

    expect(document.querySelector('a button, button a')).toBeNull();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(toggle).toHaveFocus();
    expect(screen.getByRole('button', { name: /Open navigation menu/i })).toHaveAttribute(
      'aria-expanded',
      'false'
    );
  });

  it('navigates to recipe preview detail page for /recipes/paneer-bhurji', async () => {
    window.history.pushState({}, '', '/recipes/paneer-bhurji');
    render(<App />);

    // Wait for the lazy route to finish loading under parallel test runs.
    expect(await screen.findByText('Paneer Bhurji', {}, { timeout: 4000 })).toBeInTheDocument();
    expect(screen.getByText(/Illustrative Recipe Preview:/i)).toBeInTheDocument();
    expect(screen.getByText('Sample Ingredients')).toBeInTheDocument();
  });

  it('validates login form, toggles password visibility, and redirects to /app on success', async () => {
    vi.spyOn(authService, 'loginUser').mockResolvedValueOnce({
      user: {
        id: 'u1',
        fullName: 'Alex Morgan',
        email: 'alex@example.com',
        role: 'user',
        status: 'active',
        onboardingCompleted: true,
      },
      accessToken: 'jwt-token',
    });
    vi.spyOn(authService, 'fetchPreferences').mockResolvedValueOnce({
      preferences: {
        dietaryPreference: 'vegetarian',
        preferredCuisines: ['Indian'],
        allergies: [],
        excludedIngredients: [],
        defaultServings: 2,
        maximumCookingTime: 30,
        cookingExperience: 'beginner',
        preferHighProtein: false,
      },
    });

    window.history.pushState({}, '', '/login');
    render(<App />);

    const submitBtn = await screen.findByRole('button', { name: /^Sign In$/i });
    fireEvent.click(submitBtn);

    expect(screen.getByText('Please enter a valid email address.')).toBeInTheDocument();
    expect(screen.getByText('Please enter your password.')).toBeInTheDocument();

    const passwordInput = screen.getByLabelText('Password');
    expect(passwordInput).toHaveAttribute('type', 'password');
    fireEvent.click(screen.getByRole('button', { name: /Show password/i }));
    expect(passwordInput).toHaveAttribute('type', 'text');

    fireEvent.change(screen.getByLabelText('Email Address'), {
      target: { value: 'alex@example.com' },
    });
    fireEvent.change(passwordInput, { target: { value: 'StrongPassword123!' } });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText(/Welcome back, Alex/i)).toBeInTheDocument();
    });
  });

  it('validates registration form with 12-char password and redirects to /onboarding', async () => {
    vi.spyOn(authService, 'registerUser').mockResolvedValueOnce({
      user: {
        id: 'u2',
        fullName: 'Priya Sharma',
        email: 'priya@example.com',
        role: 'user',
        status: 'active',
        onboardingCompleted: false,
      },
      accessToken: 'jwt-token',
    });

    window.history.pushState({}, '', '/register');
    render(<App />);

    const submitBtn = await screen.findByRole('button', { name: /^Create Account$/i });
    fireEvent.change(screen.getByLabelText('Full Name'), { target: { value: 'Priya Sharma' } });
    fireEvent.change(screen.getByLabelText('Email Address'), {
      target: { value: 'priya@example.com' },
    });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'short123' } });
    fireEvent.change(screen.getByLabelText('Confirm Password'), {
      target: { value: 'different123' },
    });
    fireEvent.click(submitBtn);

    expect(screen.getByText('Password must be at least 12 characters.')).toBeInTheDocument();
    expect(screen.getByText('Passwords do not match.')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'StrongPassword123!' },
    });
    fireEvent.change(screen.getByLabelText('Confirm Password'), {
      target: { value: 'StrongPassword123!' },
    });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText(/Choose your diet/i)).toBeInTheDocument();
    });
  });

  it('redirects unauthenticated users from /app to /login', async () => {
    window.history.pushState({}, '', '/app');
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText(/Welcome Back/i)).toBeInTheDocument();
    });
  });

  it('displays live diagnostics on /status and recovers on Retry Connection', async () => {
    const spy = vi
      .spyOn(systemService, 'fetchSystemDiagnostics')
      .mockResolvedValueOnce({
        backendReachable: false,
        databaseConnected: false,
        apiInfo: null,
        health: null,
        readiness: null,
        backendError: 'Backend offline.',
        databaseError: 'Backend offline.',
        checkedAt: new Date().toISOString(),
      })
      .mockResolvedValueOnce({
        backendReachable: true,
        databaseConnected: true,
        apiInfo: { application: 'FridgeChef AI', version: '1.0.0', status: 'running' },
        health: { status: 'healthy', uptime: 2.5, timestamp: new Date().toISOString() },
        readiness: {
          status: 'ready',
          database: { connected: true, readyState: 1, state: 'connected', database: 'fridgechef_db' },
        },
        backendError: null,
        databaseError: null,
        checkedAt: new Date().toISOString(),
      });

    window.history.pushState({}, '', '/status');
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Express Backend Unavailable')).toBeInTheDocument();
    });

    const retryButtons = screen.getAllByRole('button', { name: /Retry/i });
    fireEvent.click(retryButtons[0]);

    await waitFor(() => {
      expect(spy).toHaveBeenCalledTimes(2);
      expect(screen.getByText('Operational')).toBeInTheDocument();
      expect(screen.getByText('Connected')).toBeInTheDocument();
    });
  });

  it('renders custom 404 page for unknown routes', async () => {
    window.history.pushState({}, '', '/unknown-route');
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText(/Page Not Found/i)).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /Back to Home/i })).toBeInTheDocument();
    });
  });
});
