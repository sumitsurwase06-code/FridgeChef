import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useStore } from 'zustand';
import { AlertCircle, CalendarClock, CircleOff, LayoutGrid, List, Package, PackageOpen, Plus, Search, TimerOff } from 'lucide-react';
import { AppLayout } from '../../layouts/AppLayout';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { IconButton } from '../../components/ui/IconButton';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { useAuthStore } from '../../store/useAuthStore';
import { createPantryStore } from '../../store/pantryStore';
import { PantryDialog } from '../../features/pantry/PantryDialog';
import { IngredientCard } from '../../features/pantry/IngredientCard';
import { categories, locations, filters } from '../../features/pantry/options';
import { WasteHistory } from '../../features/pantry/WasteHistory';

const metrics = [
  ['totalItems', 'Total batches', Package, 'text-accent-primary'],
  ['expiringSoon', 'Expiring soon', CalendarClock, 'text-amber-300'],
  ['expired', 'Expired', TimerOff, 'text-red-300'],
  ['lowStock', 'Low stock', AlertCircle, 'text-amber-300'],
  ['outOfStock', 'Out of stock', CircleOff, 'text-red-300'],
];

export default function PantryPage() {
  const userId = useAuthStore(s => s.user?.id);
  return <AppLayout title="My Pantry" activeItem="pantry"><Inventory key={userId} /></AppLayout>;
}

function initialQuery(params) {
  const query = { page: 1 };
  for (const [key, choices] of [
    ['category', categories], ['storageLocation', locations],
    ...filters.map(([key, , options]) => [key, options.map(([value]) => ({ value }))]),
  ]) {
    const value = params.get(key);
    if (value && choices.some(option => option.value === value)) query[key] = value;
  }
  return query;
}

function Inventory() {
  const [params, setParams] = useSearchParams();
  const [store] = useState(createPantryStore);
  const { items, pagination, summary, error, loading, load, cancel, mutate } = useStore(store);
  const [query, setQuery] = useState(() => initialQuery(params));
  const [search, setSearch] = useState('');
  const [list, setList] = useState(false);
  const [dialog, setDialog] = useState(null);
  const [notice, setNotice] = useState('');
  const [history, setHistory] = useState(() => params.get('view') === 'waste');
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const filtered = query.search || query.category || query.storageLocation || query.stock || query.expiry;
  const add = () => setDialog({ mode: 'add' });

  useEffect(() => {
    const next = {};
    for (const key of ['category', 'storageLocation', 'stock', 'expiry', 'sort']) {
      if (query[key]) next[key] = query[key];
    }
    if (history) next.view = 'waste';
    if (params.toString() !== new window.URLSearchParams(next).toString()) {
      setParams(next, { replace: true, preventScrollReset: true });
    }
  }, [query, history, params, setParams]);

  useEffect(() => {
    const timer = setTimeout(() => {
      const value = search.trim() || undefined;
      setQuery(q => q.search === value ? q : { ...q, search: value, page: 1 });
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    load(query);
    // Update relative dates when the calendar rolls over in India.
    const day = 24 * 60 * 60 * 1000;
    const indiaOffset = 330 * 60 * 1000;
    const refresh = () => load(query, true);
    let timeout;
    function scheduleRefresh() {
      timeout = setTimeout(() => {
        refresh();
        scheduleRefresh();
      }, day - (Date.now() + indiaOffset) % day);
    }
    scheduleRefresh();
    window.addEventListener('focus', refresh);
    return () => {
      cancel();
      clearTimeout(timeout);
      window.removeEventListener('focus', refresh);
    };
  }, [query, load, cancel]);

  useEffect(() => {
    if (loading || error || !pagination) return;
    const lastPage = Math.max(1, pagination.totalPages);
    if (pagination.page > lastPage) setQuery(q => ({ ...q, page: lastPage }));
  }, [loading, error, pagination]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 3500);
    return () => clearTimeout(timer);
  }, [notice]);

  function reset() {
    setSearch('');
    setQuery({ page: 1 });
  }

  async function adjust(item, action) {
    if (busy) return;
    setBusy(true);
    setActionError('');
    const quantity = Math.min(1, action === 'increase' ? 1000000 - item.quantity : item.quantity);
    try {
      await mutate('stock', item, { action, quantity });
      setNotice(item.name + ' updated.');
    } catch (err) {
      setActionError(err.message || 'Could not update stock.');
    } finally {
      setBusy(false);
      setQuery(q => ({ ...q }));
    }
  }

  async function submit(fields) {
    const { mode, item } = dialog;
    await mutate(fields.action ? 'stock' : mode, item, fields);
    setDialog(null);
    setActionError('');
    setNotice({
      add: 'Ingredient added.', edit: 'Changes saved.', delete: 'Ingredient deleted.',
      consume: 'Consumption applied to stock.', waste: 'Waste recorded.', move: 'Batch moved.',
    }[mode]);
    if (mode === 'add') { setHistory(false); reset(); }
    else setQuery(q => ({ ...q }));
  }

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">Inventory<span className="text-accent-primary">.</span></h2>
          <p className="mt-2 text-sm text-text-secondary">Each batch has its own quantity and expiry date.</p>
        </div>
        <Button icon={Plus} onClick={add}>Add ingredient</Button>
      </div>
      <dl aria-label="All pantry batches" className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {metrics.map(([key, label, Icon, color], index) => (
          <div key={key} className={'rounded-2xl border border-border-primary bg-surface-primary p-4 ' + (index === 0 ? 'col-span-2 sm:col-span-1' : '')}>
            <dt className="flex flex-wrap items-center gap-2 text-xs text-text-secondary">
              <Icon aria-hidden size={16} className={color} />{label}
            </dt>
            <dd className="mt-2 font-display text-2xl font-bold tabular-nums">{summary?.[key] ?? '—'}</dd>
          </div>
        ))}
      </dl>
      <div className="flex gap-5 border-b border-border-primary text-sm font-semibold">
        {['Inventory', 'Waste history'].map((label, index) => (
          <button key={label} aria-pressed={history === Boolean(index)} onClick={() => setHistory(Boolean(index))}
            className="min-h-11 border-b-2 border-transparent text-text-secondary aria-pressed:border-accent-primary aria-pressed:text-accent-primary">
            {label}
          </button>
        ))}
      </div>
      {history ? <WasteHistory /> : <section aria-label="Pantry inventory" className="space-y-4">
        <div className="grid grid-cols-2 items-center gap-3 md:grid-cols-[minmax(0,1fr)_10rem_10rem_auto]">
          <div className="relative col-span-2 md:col-span-1">
            <Search className="absolute left-4 top-3.5 text-text-secondary" size={16} aria-hidden />
            <Input id="search-pantry" type="search" aria-label="Search ingredients" className="pl-11"
              placeholder="Search ingredients" maxLength={80} value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <Select id="filter-category" aria-label="Filter by category" value={query.category ?? ''}
            options={[{ value: '', label: 'All categories' }, ...categories]}
            onChange={e => setQuery({ ...query, category: e.target.value || undefined, page: 1 })} />
          <Select id="filter-storage" aria-label="Filter by storage" value={query.storageLocation ?? ''}
            options={[{ value: '', label: 'All locations' }, ...locations]}
            onChange={e => setQuery({ ...query, storageLocation: e.target.value || undefined, page: 1 })} />
          <div className="col-span-2 grid grid-cols-2 gap-3 md:order-last md:col-span-full md:grid-cols-3">
            {filters.map(([key, label, choices]) => (
              <div key={key} className={key === 'sort' ? 'col-span-2 md:col-span-1' : ''}>
                <Select id={'filter-' + key} aria-label={label} value={query[key] ?? ''}
                  options={choices.map(([value, text]) => ({ value, label: text }))}
                  onChange={e => setQuery({ ...query, [key]: e.target.value || undefined, page: 1 })} />
              </div>
            ))}
          </div>
          <div className="col-span-2 flex items-center gap-1 md:col-span-1">
            <IconButton label="Grid view" icon={LayoutGrid} aria-pressed={!list} className={!list ? '!border-accent-primary !text-accent-primary' : ''} onClick={() => setList(false)} />
            <IconButton label="List view" icon={List} aria-pressed={list} className={list ? '!border-accent-primary !text-accent-primary' : ''} onClick={() => setList(true)} />
          </div>
        </div>
        <div role="status" className="flex flex-wrap items-center gap-4 text-sm text-text-secondary">
          {!loading && !error && <span>{pagination.total} {pagination.total === 1 ? 'batch' : 'batches'}{filtered ? ' found' : ''}</span>}
          {filtered && <button className="text-accent-primary" onClick={reset}>Clear filters</button>}
          {notice && <span className="text-emerald-300">{notice}</span>}
        </div>
        {actionError && <p role="alert" className="text-sm text-red-300">{actionError}</p>}
        {loading ? <LoadingSpinner label="Loading pantry" /> : error ? (
          <div role="alert" className="space-y-3"><p>{error}</p><Button onClick={() => load(query)}>Retry</Button></div>
        ) : items.length ? (
          <div className={list ? 'space-y-3' : 'grid gap-4 sm:grid-cols-2 xl:grid-cols-3'}>
            {items.map(item => <IngredientCard key={item.id} item={item} list={list} open={setDialog} adjust={adjust} busy={busy} />)}
          </div>
        ) : (
          <div className="rounded-3xl border border-dashed border-border-primary px-5 py-14 text-center">
            <PackageOpen aria-hidden className="mx-auto text-accent-primary" size={40} />
            <h3 className="mt-4 font-display text-xl font-bold">{filtered ? 'No matching ingredients' : 'Your pantry is empty'}</h3>
            <p className="mb-5 mt-2 text-sm text-text-secondary">{filtered ? 'Try another name or clear your filters.' : 'Add your first ingredient to start tracking stock and expiry dates.'}</p>
            <Button variant="secondary" onClick={filtered ? reset : add}>{filtered ? 'Show all ingredients' : 'Add first ingredient'}</Button>
          </div>
        )}
        {!loading && !error && pagination.totalPages > 1 && (
          <nav aria-label="Pantry pages" className="flex flex-wrap items-center justify-center gap-3 text-sm">
            <Button variant="secondary" disabled={query.page === 1} onClick={() => setQuery({ ...query, page: query.page - 1 })}>Previous</Button>
            {query.page} / {pagination.totalPages}
            <Button variant="secondary" disabled={query.page >= pagination.totalPages} onClick={() => setQuery({ ...query, page: query.page + 1 })}>Next</Button>
          </nav>
        )}
      </section>}
      {dialog && <PantryDialog {...dialog} onClose={() => setDialog(null)} onSubmit={submit} />}
    </div>
  );
}
