import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ScanImport } from '../features/pantry/ScanImport';
import * as api from '../services/pantryService';

const milk = { name: 'Milk', normalizedName: 'Milk', category: 'dairy', quantity: 500, unit: 'ml' };
const scan = { id: 'scan-1', confirmedIngredients: [milk, { name: 'Egg', category: 'egg' }] };
const preview = {
  importedIndexes: [],
  matches: [{ ...milk, id: 'batch', quantity: 1, unit: 'l', compatibleUnits: ['ml', 'l'],
    storageLocation: 'pantry', expiryDate: null }],
};
const mount = (value = scan) => render(<MemoryRouter><ScanImport scan={value} /></MemoryRouter>);
const click = name => fireEvent.click(screen.getByRole('button', { name }));

beforeEach(() => {
  vi.spyOn(api, 'previewScanImport').mockResolvedValue(preview);
  vi.spyOn(api, 'importScan').mockResolvedValue({ importedIndexes: [0], created: 0, merged: 1, skipped: 0, recovered: 0 });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it('imports only selected ingredients with an explicit merge target', async () => {
  mount();
  click('Add to Pantry');
  const merge = await screen.findByLabelText('Add to');
  expect(merge).toHaveValue('');
  fireEvent.change(merge, { target: { value: 'batch' } });
  fireEvent.click(screen.getByLabelText('Egg'));
  click('Import selected (1)');
  expect(await screen.findByText('1 of 2 added to pantry')).toBeVisible();
  expect(api.importScan).toHaveBeenCalledWith(scan.id, [{
    index: 0, quantity: 500, unit: 'ml', storageLocation: 'pantry', expiryDate: null, mergeInto: 'batch',
  }]);
});

it('resets merge when storage changes and leaves missing measurements blank', async () => {
  mount();
  click('Add to Pantry');
  await screen.findByLabelText('Add to');
  expect(screen.getAllByLabelText('Quantity')[1]).toHaveValue(null);
  expect(screen.getAllByLabelText('Unit')[1]).toHaveValue('');
  fireEvent.change(screen.getAllByLabelText('Storage')[0], { target: { value: 'freezer' } });
  expect(screen.queryByLabelText('Add to')).toBeNull();
});

it('refreshes saved progress after an interrupted import', async () => {
  api.importScan.mockRejectedValueOnce(new Error('Disconnected'));
  mount();
  click('Add to Pantry');
  fireEvent.click(await screen.findByLabelText('Egg'));
  click('Import selected (1)');
  expect(await screen.findByRole('alert')).toHaveTextContent('Disconnected');
  api.previewScanImport.mockResolvedValue({ ...preview, importedIndexes: [0] });
  click('Add to Pantry');
  expect(await screen.findByText('1 of 2 added to pantry')).toBeVisible();
  expect(screen.queryByLabelText('Milk')).toBeNull();
});

it('hides the import action when all rows have already been saved', () => {
  mount({ ...scan, importedIndexes: [0, 1] });
  expect(screen.getByText('2 of 2 added to pantry')).toBeVisible();
  expect(screen.queryByText('Add to Pantry')).toBeNull();
});
