import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from '../App';
import * as authService from '../services/authService';
import * as scanService from '../services/scanService';
import { useAuthStore } from '../store/useAuthStore';
import { useScanStore } from '../store/useScanStore';

function authenticateTestUser() {
  const user = {
    id: 'u1',
    fullName: 'Alex Morgan',
    email: 'alex@example.com',
    role: 'user',
    status: 'active',
    onboardingCompleted: true,
  };
  vi.spyOn(authService, 'refreshAuthSession').mockResolvedValue({
    user,
    accessToken: 'jwt-token',
  });
  vi.spyOn(authService, 'fetchPreferences').mockResolvedValue({
    preferences: null,
  });
  useAuthStore.setState({
    user,
    accessToken: 'jwt-token',
    isAuthenticated: true,
    isInitializing: false,
    isLoading: false,
    error: null,
  });
}

describe('FridgeChef AI Scanner Frontend (Phase 4)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useAuthStore.getState().clearSession();
    useAuthStore.setState({ isInitializing: false });
    useScanStore.getState().resetCurrentScan();
    useScanStore.setState({ scans: [], isScanning: false, isLoading: false, isConfirming: false, error: null });

    vi.spyOn(authService, 'refreshAuthSession').mockRejectedValue(
      new Error('No active session')
    );

    if (!globalThis.URL.createObjectURL) {
      globalThis.URL.createObjectURL = vi.fn(() => 'blob:mock-preview');
    } else {
      vi.spyOn(globalThis.URL, 'createObjectURL').mockReturnValue('blob:mock-preview');
    }
    if (!globalThis.URL.revokeObjectURL) {
      globalThis.URL.revokeObjectURL = vi.fn();
    } else {
      vi.spyOn(globalThis.URL, 'revokeObjectURL').mockImplementation(() => {});
    }
  });

  it('redirects unauthenticated users from /app/scan to /login', async () => {
    window.history.pushState({}, '', '/app/scan');
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText(/Welcome Back/i)).toBeInTheDocument();
    });
  });

  it('validates uploaded image type and renders preview for valid PNG', async () => {
    authenticateTestUser();
    window.history.pushState({}, '', '/app/scan');
    render(<App />);

    await screen.findByText(/Intelligent Scanner/i);

    const fileInput = document.querySelector('input[type="file"]');
    const badFile = new globalThis.File(['<svg></svg>'], 'bad.svg', { type: 'image/svg+xml' });
    fireEvent.change(fileInput, { target: { files: [badFile] } });

    expect(
      screen.getByText(/Unsupported file format/i)
    ).toBeInTheDocument();

    const goodFile = new globalThis.File([new Uint8Array([137, 80, 78, 71])], 'fridge.png', {
      type: 'image/png',
    });
    fireEvent.change(fileInput, { target: { files: [goodFile] } });

    await waitFor(() => {
      expect(screen.getByText('fridge.png')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Replace/i })).toBeInTheDocument();
    });
  });

  it('restores confirmed rows and the pantry action after a scan detail retry', async () => {
    authenticateTestUser();
    vi.spyOn(scanService, 'getScanById')
      .mockRejectedValueOnce(new Error('Connection interrupted'))
      .mockResolvedValue({
        id: 'retry', source: 'upload', status: 'confirmed',
        confirmedIngredients: [{ itemId: 'a', name: 'Tomato', quantity: 2, unit: 'piece', category: 'vegetable' }],
      });
    window.history.pushState({}, '', '/app/scans/retry');
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Retry' }, { timeout: 3000 }));
    expect(await screen.findByRole('button', { name: 'Add to Pantry' })).toBeVisible();
    expect(screen.getByDisplayValue('Tomato')).toBeVisible();
    expect(screen.queryByText('Connection interrupted')).toBeNull();
  });

  it('keeps failed scans out of ingredient confirmation', async () => {
    authenticateTestUser();
    vi.spyOn(scanService, 'getScanById').mockResolvedValue({
      id: 'failed', source: 'camera', status: 'failed', warnings: ['Recognition unavailable'],
    });
    window.history.pushState({}, '', '/app/scans/failed');
    render(<App />);
    await screen.findByText('Recognition unavailable');
    expect(screen.queryByText('Confirm Ingredients')).toBeNull();
    expect(screen.queryByText('Add to Pantry')).toBeNull();
  });

  it('handles camera permission denial gracefully', async () => {
    authenticateTestUser();
    Object.defineProperty(globalThis.navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockRejectedValue(
          Object.assign(new Error('Permission denied'), { name: 'NotAllowedError' })
        ),
      },
    });

    window.history.pushState({}, '', '/app/scan');
    render(<App />);

    const cameraTab = await screen.findByRole('tab', { name: /Use Camera/i });
    fireEvent.click(cameraTab);

    await waitFor(() => {
      expect(screen.getByText(/Camera Unavailable/i)).toBeInTheDocument();
      expect(screen.getByText(/Camera permission was denied/i)).toBeInTheDocument();
    });
  });

  it('shows scanning progress during pending upload and recovers on provider failure', async () => {
    authenticateTestUser();
    let rejectScan;
    vi.spyOn(scanService, 'uploadIngredientScan').mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          rejectScan = reject;
        })
    );

    window.history.pushState({}, '', '/app/scan');
    render(<App />);

    await screen.findByText(/Intelligent Scanner/i);
    const fileInput = document.querySelector('input[type="file"]');
    const goodFile = new globalThis.File([new Uint8Array([137, 80, 78, 71])], 'veggies.png', {
      type: 'image/png',
    });
    fireEvent.change(fileInput, { target: { files: [goodFile] } });

    const consent = await screen.findByRole('checkbox');
    fireEvent.click(consent);
    const scanButtons = screen.getAllByRole('button', { name: /^Scan Ingredients$/i });
    fireEvent.click(scanButtons[scanButtons.length - 1]);

    await waitFor(() => {
      expect(screen.getByText(/Analyzing your ingredients/i)).toBeInTheDocument();
    });

    rejectScan({ message: 'AI provider temporarily unavailable.' });

    await waitFor(() => {
      expect(
        screen.getByText(/AI provider temporarily unavailable/i)
      ).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Enter Manually/i })).toBeInTheDocument();
    });
  });

  it('submits manual ingredient entry without Gemini', async () => {
    authenticateTestUser();
    vi.spyOn(scanService, 'createManualScan').mockResolvedValueOnce({
      id: 'scan-manual-1',
      source: 'manual',
      status: 'confirmed',
      detectedIngredients: [],
      confirmedIngredients: [
        { itemId: 'i1', name: 'Onion', normalizedName: 'Onion', category: 'vegetable', quantity: 2, unit: 'piece' },
      ],
      warnings: [],
      createdAt: new Date().toISOString(),
    });
    vi.spyOn(scanService, 'getScanById').mockResolvedValueOnce({
      id: 'scan-manual-1',
      source: 'manual',
      status: 'confirmed',
      detectedIngredients: [],
      confirmedIngredients: [
        { itemId: 'i1', name: 'Onion', normalizedName: 'Onion', category: 'vegetable', quantity: 2, unit: 'piece' },
      ],
      warnings: [],
      createdAt: new Date().toISOString(),
    });

    window.history.pushState({}, '', '/app/scan');
    render(<App />);

    const manualTab = await screen.findByRole('tab', { name: /Manual Entry/i });
    fireEvent.click(manualTab);

    const nameInput = await screen.findByLabelText('Ingredient Name');
    fireEvent.change(nameInput, { target: { value: 'Onion' } });
    fireEvent.click(screen.getByRole('button', { name: /Confirm Ingredients/i }));

    await waitFor(() => {
      expect(screen.getByText(/Confirmed Ingredients/i)).toBeInTheDocument();
    });
  });

  it('allows editing detected ingredients and confirming scan results', async () => {
    authenticateTestUser();
    vi.spyOn(scanService, 'getScanById').mockResolvedValue({
      id: 'scan-ai-1',
      source: 'upload',
      status: 'review',
      model: 'gemini-2.5-flash',
      detectedIngredients: [
        {
          itemId: 'i1',
          name: 'Tomatoes',
          normalizedName: 'Tomato',
          category: 'vegetable',
          quantity: 3,
          unit: 'piece',
          certainty: 'uncertain',
        },
      ],
      confirmedIngredients: [],
      warnings: [],
      createdAt: new Date().toISOString(),
    });

    vi.spyOn(scanService, 'confirmScan').mockResolvedValueOnce({
      alreadyConfirmed: false,
      scan: {
        id: 'scan-ai-1',
        source: 'upload',
        status: 'confirmed',
        model: 'gemini-2.5-flash',
        detectedIngredients: [],
        confirmedIngredients: [
          {
            itemId: 'i1',
            name: 'Roma Tomato',
            normalizedName: 'Roma Tomato',
            category: 'vegetable',
            quantity: 3,
            unit: 'piece',
          },
        ],
        warnings: [],
        createdAt: new Date().toISOString(),
      },
    });

    window.history.pushState({}, '', '/app/scans/scan-ai-1');
    render(<App />);

    const nameInput = await screen.findByDisplayValue('Tomatoes', {}, { timeout: 3000 });
    expect(screen.getByText(/Uncertain detection/i)).toBeInTheDocument();

    fireEvent.change(nameInput, { target: { value: 'Roma Tomato' } });
    fireEvent.click(screen.getByRole('button', { name: /Confirm Ingredients/i }));

    await waitFor(() => {
      expect(screen.getByText(/Confirmed Ingredients/i)).toBeInTheDocument();
    });
  });

  it('discards cached and in-flight history after sign out', async () => {
    authenticateTestUser();
    const scans = [{ id: 'private' }];
    useScanStore.setState({ scans, currentScan: scans[0] });
    vi.spyOn(scanService, 'listScans').mockResolvedValue({ scans, pagination: {} });
    const pending = useScanStore.getState().fetchScans();
    useAuthStore.getState().clearSession();
    await pending;
    expect(useScanStore.getState().scans).toEqual([]);
    expect(useScanStore.getState().currentScan).toBeNull();
  });

  it('returns to the previous page after removing the last scan on page two', async () => {
    authenticateTestUser();
    const list = vi.spyOn(scanService, 'listScans').mockImplementation(async ({ page }) => ({
      scans: [{ id: 'scan-' + page, source: page === 1 ? 'camera' : 'upload', status: 'confirmed' }],
      pagination: { page, limit: 10, total: 11, totalPages: 2 },
    }));
    vi.spyOn(scanService, 'deleteScan').mockResolvedValue();
    window.history.pushState({}, '', '/app/scans');
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Next' }));
    await screen.findByText('Image Upload');
    fireEvent.click(screen.getByRole('button', { name: /Delete scan/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete Scan' }));
    await waitFor(() => expect(list.mock.calls.map(([query]) => query.page)).toEqual([1, 2, 1]));
  });

  it('renders scan history and supports deletion confirmation', async () => {
    authenticateTestUser();
    vi.spyOn(scanService, 'listScans').mockResolvedValue({
      scans: [
        {
          id: 'scan-hist-1',
          source: 'upload',
          status: 'confirmed',
          detectedIngredients: [{ name: 'Tomato' }],
          confirmedIngredients: [{ name: 'Tomato' }],
          createdAt: new Date().toISOString(),
        },
      ],
      pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });
    vi.spyOn(scanService, 'deleteScan').mockResolvedValueOnce();

    window.history.pushState({}, '', '/app/scans');
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Image Upload')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Delete scan/i }));
    expect(screen.getByText('Delete Scan Record')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^Delete Scan$/i }));

    await waitFor(() => {
      expect(screen.getByText(/No Scans Found/i)).toBeInTheDocument();
    });
  });
});
