import { LoadingState, LoadError } from '../../components/common/RequestState';
import { EmptyIllustration } from '../../components/common/EmptyState';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ChevronRight, Pencil, Plus, ShoppingBasket, Trash2 } from 'lucide-react';
import { AppLayout } from '../../layouts/AppLayout';
import { Button } from '../../components/ui/Button';
import { categories, labelFor } from '../../features/pantry/options';
import { PurchaseTransfer } from '../../features/shopping/PurchaseTransfer';
import { ShoppingExport } from '../../features/shopping/ShoppingExport';
import { ShoppingGroups } from '../../features/shopping/ShoppingGroups';
import { ShoppingEditor } from '../../features/shopping/ShoppingEditor';
import { loadShopping, saveList, deleteList, saveItem, removeItems } from '../../services/shoppingLists';

const panel = 'ui-card p-5';
const accent = 'font-semibold text-accent-primary';
const root = '/app/shopping-list';

function Progress({ list }) {
  const complete = list.total > 0 && !list.remaining;
  return <div className="space-y-2">
    <div className="flex flex-wrap justify-between gap-2 text-sm">
      <span className="text-text-secondary">{list.purchased} of {list.total} purchased</span>
      <strong className={complete ? 'text-emerald-300' : 'text-accent-primary'}>
        {complete ? 'All done' : list.total ? list.remaining + ' left' : 'Empty list'}
      </strong>
    </div>
    <div role="progressbar" aria-label={list.name + ' shopping progress'} aria-valuenow={list.purchased}
      aria-valuemin={0} aria-valuemax={list.total || 1} className="h-2 overflow-hidden rounded-full bg-border-primary">
      <div className={'h-full rounded-full transition-all ' + (complete ? 'bg-emerald-400' : 'bg-accent-primary')}
        style={{ width: (list.total ? list.purchased / list.total * 100 : 0) + '%' }} />
    </div>
  </div>;
}

function Lists({ lists, pagination, create }) {
  const { page, totalPages } = pagination;
  return <>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="font-display text-2xl font-bold">My lists</h2>
      <Button icon={Plus} onClick={create}>New list</Button>
    </div>
    {!lists.length && <div className={panel + ' py-12 text-center'}>
      <EmptyIllustration icon={ShoppingBasket} />
      {page === 1 ? <><h3 className="text-lg font-bold">Plan your next grocery trip</h3>
        <p className="mt-2 text-text-secondary">Create a list, add ingredients and check them off as you shop.</p></>
        : <Link className={accent} to={root}>Return to all lists</Link>}
    </div>}
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {lists.map(list => <Link key={list.id} to={'?list=' + list.id + '&page=' + page}
        className={panel + ' min-w-0 space-y-5 transition-colors hover:border-accent-primary/60'}>
        <div className="flex items-center justify-between gap-3">
          <h3 className="min-w-0 break-words text-lg font-bold">{list.name}</h3><ChevronRight className="shrink-0 text-accent-primary" />
        </div>
        <Progress list={list} />
        <p className="text-xs text-text-secondary">Updated {new Date(list.updatedAt).toLocaleDateString()}</p>
      </Link>)}
    </div>
    {totalPages > 1 && <nav className="flex justify-between">
      <span>{page > 1 && <Link className={accent} to={'?page=' + (page - 1)}>Previous</Link>}</span>
      {page} / {totalPages}
      <span>{page < totalPages && <Link className={accent} to={'?page=' + (page + 1)}>Next</Link>}</span>
    </nav>}
  </>;
}

function Workspace({ id, page, retry, navigate }) {
  const [data, setData] = useState(null);
  const [failure, setFailure] = useState('');
  const [editor, setEditor] = useState(null);
  const [transfer, setTransfer] = useState(false);
  const [added, setAdded] = useState(0);
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState('All');
  const [search, setSearch] = useState('');
  useEffect(() => {
    const controller = new window.AbortController();
    loadShopping(id, page, controller.signal).then(result => {
      if (!controller.signal.aborted) setData(result);
    }).catch(err => {
      if (!controller.signal.aborted) setFailure(err.status === 404 ? 'List unavailable.' : 'Could not load your shopping lists.');
    });
    return () => controller.abort();
  }, [id, page]);

  async function save(fields) {
    const list = editor.kind === 'list' ? await saveList(id, fields.name)
      : await saveItem(id, editor.current?.id, fields);
    setEditor(null);
    setFailure('');
    if (!id) navigate({ list: list.id });
    else {
      setData({ list });
      setFilter('All');
      setSearch('');
    }
  }

  async function mutate(action, prompt) {
    if (busy || (prompt && !window.confirm(prompt))) return;
    setBusy(true);
    setFailure('');
    try {
      const list = await action();
      if (list) setData({ list });
      else navigate({}, { replace: true });
    } catch {
      setData(data);
      setFailure('Could not confirm the update. Reload to check your list.');
    } finally {
      setBusy(false);
    }
  }

  const list = data?.list;
  function toggle(row) {
    if (busy) return;
    const purchased = !row.purchased;
    const count = list.purchased + (purchased ? 1 : -1);
    setData({ list: { ...list, purchased: count, remaining: list.total - count,
      items: list.items.map(item => item.id === row.id ? { ...item, purchased } : item) } });
    mutate(() => saveItem(id, row.id, { purchased }));
  }
  const visible = list?.items.filter(row => (filter === 'All' || row.purchased === (filter === 'Purchased'))
    && [row.name, row.notes, labelFor(categories, row.category)].join(' ').toLowerCase().includes(search.trim().toLowerCase()));

  return <>
    {id && <Link to={page > 1 ? '?page=' + page : root} className={'inline-flex items-center gap-2 ' + accent}><ArrowLeft size={17} />All lists</Link>}
    {failure && !data && <LoadError message={failure} label="Reload" retry={retry} reconnect={failure !== 'List unavailable.'} />}
    {failure && data && <p role="alert">{failure} <button onClick={retry} className={accent}>Reload</button></p>}
    {!data && !failure && <LoadingState label="Loading shopping lists…" />}
    {data && !id && <Lists {...data} create={() => setEditor({ kind: 'list' })} />}
    {list && <fieldset disabled={busy} className="min-w-0 space-y-5">
      <section className={panel + ' space-y-5'}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="min-w-0 break-words font-display text-2xl font-bold">{list.name}</h2>
          <Button icon={Plus} onClick={() => setEditor({ kind: 'item' })}>Add item</Button>
        </div>
        <div aria-live="polite"><Progress list={list} /></div>
        {!!list.total && <ShoppingExport list={list} visible={visible} />}
        {list.items.some(row => row.purchased && !row.transferred) &&
          <button className={accent} onClick={() => setTransfer(true)}>Transfer to pantry</button>}
        {!!added && <p role="status">Added to pantry: {added}. <Link to="/app/pantry" className={accent}>View pantry</Link></p>}
        <div className="flex flex-wrap gap-4 text-sm">
          <button className={accent} onClick={() => setEditor({ kind: 'list', current: list })}>Rename list</button>
          {!!list.purchased && <button onClick={() => mutate(() => removeItems(id, 'purchased'), 'Remove all purchased items from this list, including hidden items?')}>Clear purchased</button>}
          <button className="ml-auto text-red-300" onClick={() => mutate(async () => { await deleteList(id); }, 'Delete ' + list.name + ' and all its items?')}>Delete list</button>
        </div>
      </section>
      {!!list.total && <div className="flex flex-wrap items-center justify-between gap-3">
        <input aria-label="Search items" type="search" placeholder="Search items, notes or categories" value={search}
          onChange={event => setSearch(event.target.value)} className="min-w-0 flex-1 basis-64 rounded-xl border border-border-primary bg-bg-secondary p-3" />
        <div className="flex flex-wrap gap-1">
          {['All', 'To buy', 'Purchased'].map(value => <button key={value} aria-pressed={filter === value}
            className="rounded-xl px-3 py-2 text-sm font-semibold aria-pressed:bg-accent-primary aria-pressed:text-black"
            onClick={() => setFilter(value)}>{value}</button>)}
        </div>
      </div>}
      {!visible.length ? <div className={panel + ' text-center'}>
        <ShoppingBasket className="mx-auto mb-3 text-accent-primary" size={32} />
        {list.total ? <button className={accent} onClick={() => { setSearch(''); setFilter('All'); }}>No matches · Show all items</button>
          : <p>Add your first grocery item.</p>}
      </div> : <ShoppingGroups key={JSON.stringify([search, filter, list.total])} items={list.items} visible={visible}>
        {row => <li key={row.id} className="flex items-center gap-1 p-2 sm:gap-3 sm:p-4">
          <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 p-2">
            <input type="checkbox" className="size-5 shrink-0 accent-accent-primary" aria-label={'Purchased ' + row.name}
              disabled={!!row.transferLocation} checked={row.purchased} onChange={() => toggle(row)} />
            <span className="min-w-0 break-words">
              <strong className={row.purchased ? 'text-text-secondary line-through' : ''}>{row.name}</strong>
              <span className="block text-sm text-text-secondary">{row.quantity} {row.unit} · {labelFor(categories, row.category)}</span>
              {row.transferLocation && <span className="block text-sm text-accent-primary">{row.transferred ? 'Transferred to pantry' : 'Transfer pending'}</span>}
              {row.notes && <span className="block whitespace-pre-wrap text-sm text-text-secondary">{row.notes}</span>}
            </span>
          </label>
          {!row.transferLocation && <button aria-label={'Edit ' + row.name} onClick={() => setEditor({ kind: 'item', current: row })} className="p-3 text-accent-primary"><Pencil size={17} /></button>}
          <button aria-label={'Remove ' + row.name} onClick={() => mutate(() => removeItems(id, row.id), 'Remove ' + row.name + ' from this list?')} className="p-3 text-red-300"><Trash2 size={17} /></button>
        </li>}
      </ShoppingGroups>}
      <p className="text-xs text-text-secondary">Checking off purchases leaves pantry quantities unchanged.</p>
    </fieldset>}
    {transfer && <PurchaseTransfer list={list} close={() => setTransfer(false)} reload={retry}
      complete={(updated, count) => { setData({ list: updated }); setTransfer(false); setAdded(count); setFailure(''); }} />}
    {editor && <ShoppingEditor {...editor} close={() => setEditor(null)} save={save} />}
  </>;
}

export default function ShoppingListPage() {
  const [params, navigate] = useSearchParams();
  const [revision, setRevision] = useState(0);
  const id = params.get('list') || '';
  const page = Math.min(100000, Math.max(1, Math.floor(Number(params.get('page')) || 1)));
  return <AppLayout title="Shopping List" activeItem="shopping-list">
    <div className="mx-auto max-w-4xl space-y-5">
      {id && !/^[a-f0-9]{24}$/i.test(id) ? <Link className={accent} to={root}>Invalid list link · View all lists</Link>
        : <Workspace key={[id, page, revision].join(':')} id={id} page={page} navigate={navigate} retry={() => setRevision(value => value + 1)} />}
    </div>
  </AppLayout>;
}
