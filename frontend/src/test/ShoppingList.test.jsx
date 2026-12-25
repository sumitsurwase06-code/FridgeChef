import { afterEach, it, expect, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import * as api from '../services/shoppingLists';
import { shoppingCsv } from '../features/shopping/formatGroceries';
import ShoppingListPage from '../pages/user/ShoppingListPage';

vi.mock('../layouts/AppLayout', () => ({ AppLayout: ({ children }) => children }));
afterEach(() => {
  cleanup();
  window.localStorage.removeItem('fridgechef.shopping.view');
  vi.restoreAllMocks();
});

const id = '123456789012345678901234';
const item = { id: 'rice', name: 'Rice', quantity: 1, category: 'grain', unit: 'kg', notes: '', purchased: false };
const list = { id, name: 'Friday', total: 1, remaining: 1, purchased: 0, items: [item] };
const mount = path => render(<MemoryRouter initialEntries={[path]}><ShoppingListPage /></MemoryRouter>);

it('escapes CSV quotes, multiline notes and spreadsheet formulas', () => {
  const row = { ...item, name: '=1+2', notes: ' @note,"fresh"\nonly' };
  expect(shoppingCsv([row], true)).toContain(`"'=1+2","1","kg","Grain","No","' @note,""fresh""\nonly"`);
  expect(shoppingCsv([row], false)).not.toContain('fresh');
});

it('shares only the selected scope and keeps notes private by default', async () => {
  const items = [{ ...item, notes: 'private note' }, { ...item, id: 'tea', name: 'Tea', purchased: true }];
  vi.spyOn(api, 'loadShopping').mockResolvedValue({ list: { ...list, items, total: 2, purchased: 1 } });
  const share = vi.fn().mockResolvedValue(undefined);
  const writeText = vi.fn().mockResolvedValue(undefined);
  mount('/app/shopping-list?list=' + id);
  fireEvent.click(await screen.findByText('Export, print or share'));
  fireEvent.change(screen.getByLabelText('Include groceries'), { target: { value: 'remaining' } });
  const preview = screen.getByLabelText('Shopping list preview');
  expect(preview.value).toBe('Friday\n\nGrain\n[ ] Rice — 1 kg');
  try {
    vi.stubGlobal('navigator', { share, clipboard: { writeText } });
    fireEvent.click(screen.getByText('Share'));
    expect(share).toHaveBeenCalledWith({ title: 'Friday', text: preview.value });
    fireEvent.change(screen.getByLabelText('Include groceries'), { target: { value: 'all' } });
    fireEvent.click(screen.getByLabelText('Include item notes'));
    expect(preview.value).toContain('private note');
    expect(preview.value).toContain('[x] Tea');
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    fireEvent.click(screen.getByText('Share'));
    expect(await screen.findByText('Shopping list copied.')).toBeVisible();
    expect(writeText).toHaveBeenCalledWith(preview.value);
  } finally {
    vi.unstubAllGlobals();
  }
});

it('retries a failed page and loads a paginated summary', async () => {
  const load = vi.spyOn(api, 'loadShopping').mockRejectedValueOnce(new Error())
    .mockResolvedValue({ lists: [list], pagination: { page: 2, totalPages: 3 } });
  mount('/app/shopping-list?page=2');
  fireEvent.click(await screen.findByText('Reload'));
  expect(await screen.findByText('Friday')).toBeVisible();
  expect(load).toHaveBeenLastCalledWith('', 2, expect.anything());
  expect(screen.getByText('Next')).toHaveAttribute('href', '/app/shopping-list?page=3');
});

it('preserves the purchase state after an unsuccessful update and allows retry', async () => {
  vi.spyOn(api, 'loadShopping').mockResolvedValue({ list });
  const save = vi.spyOn(api, 'saveItem').mockRejectedValueOnce(new Error()).mockResolvedValue({
    ...list, remaining: 0, purchased: 1, items: [{ ...item, purchased: true }],
  });
  mount('/app/shopping-list?list=' + id);
  const checkbox = await screen.findByLabelText('Purchased Rice');
  fireEvent.click(checkbox);
  await screen.findByRole('alert');
  expect(checkbox).not.toBeChecked();
  fireEvent.click(checkbox);
  expect(await screen.findByText('All done')).toBeVisible();
  expect(save).toHaveBeenCalledWith(id, item.id, { purchased: true });
  expect(checkbox).toBeChecked();
});

it('groups visible groceries while counting the full category and remembers list order', async () => {
  const items = [
    { ...item, id: 'milk', name: 'Milk', category: 'dairy' },
    item,
    { ...item, id: 'oats', name: 'Oats', purchased: true },
    { ...item, id: 'extra', name: 'Extra', category: undefined },
  ];
  vi.spyOn(api, 'loadShopping').mockResolvedValue({ list: { ...list, items, total: 4, purchased: 1, remaining: 3 } });
  const path = '/app/shopping-list?list=' + id;
  const view = mount(path);
  const grain = await screen.findByRole('button', { name: /Grain.*1\/2 bought/ });
  expect(screen.getByRole('heading', { name: /Other/ })).toBeVisible();
  fireEvent.click(grain);
  expect(screen.getByLabelText('Purchased Rice')).not.toBeVisible();
  fireEvent.click(screen.getByText('To buy'));
  expect(screen.getByLabelText('Purchased Rice')).toBeVisible();
  expect(screen.getByText('1/2 bought')).toBeVisible();
  expect(screen.queryByLabelText('Purchased Oats')).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Search items'), { target: { value: 'rice' } });
  expect(screen.queryByRole('heading', { name: /Dairy/ })).not.toBeInTheDocument();
  fireEvent.click(screen.getByText('List order'));
  view.unmount();
  mount(path);
  expect(await screen.findByText('List order')).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getAllByRole('checkbox')[0]).toHaveAccessibleName('Purchased Milk');
});

it('does not delete a list if confirmation is declined', async () => {
  vi.spyOn(api, 'loadShopping').mockResolvedValue({ list });
  vi.spyOn(window, 'confirm').mockReturnValue(false);
  const remove = vi.spyOn(api, 'deleteList');
  mount('/app/shopping-list?list=' + id);
  fireEvent.click(await screen.findByText('Delete list'));
  expect(remove).not.toHaveBeenCalled();
});
