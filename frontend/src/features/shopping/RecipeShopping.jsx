import { useEffect, useRef, useState } from 'react';
import { ShoppingCart, CheckCircle, ChevronDown } from 'lucide-react';
import { importRecipe, importPlan, loadShopping, previewPlanShopping, previewShortfalls } from '../../services/shoppingLists';

const field = 'ui-field mt-1';
const link = 'text-accent-primary disabled:opacity-40';

function Destination({ page, change, choose }) {
  const [result, setResult] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new window.AbortController();
    loadShopping(null, page, controller.signal).then(value => {
      if (!controller.signal.aborted) setResult(value);
    }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [page, attempt]);
  if (failed) return <p role="alert">Could not load lists. <button type="button" className={link}
    onClick={() => { setFailed(false); setAttempt(attempt + 1); }}>Retry</button></p>;
  if (!result) return <p role="status">Loading lists…</p>;
  if (!result.lists.length) return <p>No lists here. Choose New list to create one.</p>;
  return <>
    <label className="block">Destination list
      <select className={field} required defaultValue="" onChange={event => choose(event.target.value)}>
        <option value="">Choose a list</option>
        {result.lists.map(list => <option key={list.id} value={list.id}>{list.name} ({list.total} {list.total === 1 ? 'item' : 'items'})</option>)}
      </select>
    </label>
    {result.pagination.totalPages > 1 && <div className="flex justify-between">
      <button type="button" className={link} disabled={page === 1} onClick={() => change(page - 1)}>Previous lists</button>
      <button type="button" className={link} disabled={page >= result.pagination.totalPages} onClick={() => change(page + 1)}>Next lists</button>
    </div>}
  </>;
}

export function RecipeShopping({ recipe, servings, pending }) {
  return <ShoppingSelection title={recipe.title} ingredients={recipe.ingredients} servings={servings} pending={pending}
    save={importRecipe} source={{ recipeId: recipe.id, version: recipe.version, servings }}
    quantity={row => row.quantity * servings / recipe.servings} />;
}

export function PlanShopping({ start, weekly }) {
  const [attempt, setAttempt] = useState(0);
  const [preview, setPreview] = useState(null);
  const [failed, setFailed] = useState(false);
  const days = weekly ? 7 : 1;
  useEffect(() => {
    if (!attempt) return;
    const controller = new window.AbortController();
    previewPlanShopping(start, days, controller.signal).then(result => {
      if (!controller.signal.aborted) setPreview(result);
    }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [attempt, start, days]);
  function reload(next) {
    setPreview(null);
    setFailed(false);
    setAttempt(next);
  }
  if (!attempt) return <button className={'flex items-center gap-2 rounded-xl border border-accent-primary/50 px-4 py-3 ' + link}
    onClick={() => reload(1)}><ShoppingCart size={18} />Shop this {weekly ? 'week' : 'day'}</button>;
  return <div className="min-w-0 text-sm">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <strong>Shopping for {start}{weekly && preview && ' – ' + preview.end}</strong>
      <button className={link} onClick={() => reload(attempt + 1)}>Refresh preview</button>
      <button className={link} onClick={() => reload(0)}>Close preview</button>
    </div>
    {failed ? <p role="alert">Could not load ingredients. Refresh the preview to retry.</p>
      : !preview ? <p role="status">Loading ingredients…</p> : <>
        {preview.skipped > 0 && <p className="text-amber-300">Unavailable dishes or dietary conflicts skipped: {preview.skipped}</p>}
        {!preview.ingredients.length ? <p>No eligible ingredients in this plan.</p> :
          <ShoppingSelection title={(weekly ? 'Week of ' : 'Groceries for ') + start} ingredients={preview.ingredients}
            maxItems={preview.maxItems} quantity={row => row.quantity}
            save={importPlan} source={{ start, days, revision: preview.revision }} />}
      </>}
  </div>;
}

function usePantryPreview(request) {
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!request) return;
    const controller = new window.AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const data = await previewShortfalls(JSON.parse(request), controller.signal);
        if (!controller.signal.aborted) setResult({ request, attempt, ...data });
      } catch (err) {
        if (!controller.signal.aborted) setResult({ request, attempt,
          error: err.status === 409 ? err.message : 'Could not preview shopping quantities.' });
      }
    }, 180);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [request, attempt]);
  const current = request && result?.request === request && result.attempt === attempt ? result : null;
  return [current, () => setAttempt(value => value + 1)];
}

export function ShoppingSelection({ title, ingredients, servings, pending, save, source, quantity, maxItems }) {
  const [open, setOpen] = useState(!servings);
  const [existing, setExisting] = useState(false);
  const [page, setPage] = useState(1);
  const [listId, setListId] = useState('');
  const [name, setName] = useState(title.slice(0, 80));
  const [selected, setSelected] = useState(() => ingredients.map(row => !row.optional));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(null);
  const top = useRef(null);
  const indices = selected.flatMap((checked, i) => checked ? [i] : []);
  const [subtract, setSubtract] = useState(true);
  const request = open && indices.length && !pending && !(indices.length > maxItems)
    ? JSON.stringify({ ...source, indices, subtract, listId: existing && listId ? listId : undefined }) : null;
  const [preview, refresh] = usePantryPreview(request);
  const amounts = new Map(indices.map((index, i) => [index, preview?.quantities?.[i]]));
  const count = preview?.totals?.length;
  const covered = preview?.quantities?.filter(value => value === 0).length;
  function change(pageNumber) {
    setListId('');
    setPage(pageNumber);
    setError('');
  }

  async function submit(event) {
    event.preventDefault();
    if (busy || pending || !count || indices.length > maxItems) return;
    setBusy(true);
    setError('');
    try {
      const list = await save({ ...source, indices, pantryRevision: preview?.pantryRevision,
        ...(existing ? { listId } : { name: name.trim() }) });
      setSaved({ list, count, servings });
      setOpen(false);
      window.requestAnimationFrame(() => top.current?.scrollIntoView({ block: 'nearest' }));
    } catch (err) {
      if (err.code === 'PANTRY_ITEM_CONFLICT') refresh();
      setError(err.code === 'SHOPPING_LIST_FULL' ? 'Not enough space. Select fewer items or another list.'
        : err.status === 404 ? 'Recipe or list unavailable. Reopen the recipe and check your list.'
          : [400, 409].includes(err.status) ? err.message : 'Could not confirm the import. Check your list before retrying.');
    } finally {
      setBusy(false);
    }
  }

  return <section ref={top} className="my-3 ui-card p-3 text-sm">
    <button className={'w-full px-2 ' + link} aria-expanded={open} disabled={busy}
      onClick={() => { refresh(); setOpen(!open); setSaved(null); change(1); }}>
      <ShoppingCart size={18} />Add to shopping list<ChevronDown className={'ml-auto ' + (open ? 'rotate-180' : '')} size={17} />
    </button>
    {saved && <div role="status" className="space-y-2 p-2">
      <CheckCircle className="inline text-emerald-300" size={16} /> Updated {saved.list.name}. {saved.list.remaining} left to buy.
      <a className="block font-bold text-accent-primary underline" href={'/app/shopping-list?list=' + saved.list.id}>View shopping list</a>
    </div>}
    {open && <form onSubmit={submit}>
      <fieldset disabled={busy || pending} className="min-w-0 space-y-3 pt-2">
        <div className="grid grid-cols-2 gap-2">
          {['New list', 'Existing list'].map((title, i) => <button key={title} type="button" aria-pressed={existing === !!i}
            className="rounded-xl border border-border-primary aria-pressed:border-accent-primary aria-pressed:text-accent-primary"
            onClick={() => { if (existing !== !!i) { setExisting(!!i); change(1); } }}>{title}</button>)}
        </div>
        {existing ? <Destination key={page} page={page} change={change} choose={setListId} />
          : <label className="block">List name<input className={field} value={name} maxLength={80} required onChange={event => setName(event.target.value)} /></label>}
        <button type="button" aria-pressed={subtract} onClick={() => { setSubtract(!subtract); setError(''); refresh(); }}
          className="flex w-full items-center justify-between gap-2 rounded-xl border border-border-primary px-3 py-2 aria-pressed:border-accent-primary">
          Subtract pantry stock <strong className="text-accent-primary">{subtract ? 'On' : 'Off'}</strong>
        </button>
        <p className="text-text-secondary">{subtract ? 'Missing quantities' : 'Full quantities'} for {servings ? servings + (servings === 1 ? ' serving' : ' servings') : 'each scheduled dish'}. Pantry stock stays unchanged.</p>
        {request && !preview && <p role="status">Calculating shopping quantities…</p>}
        {preview?.error && <p role="alert">{preview.error} <button type="button" className={link} onClick={refresh}>Retry</button></p>}
        {preview?.quantities && <p role="status" className="text-emerald-300">
          {count ? count + ' to buy' + (subtract ? ' · ' + covered + ' covered by pantry' : '') : 'Your pantry covers all selected ingredients.'}
        </p>}
        <div className="flex justify-between">
          <button type="button" className={link} onClick={() => setSelected(selected.map(() => true))}>Select all</button>
          <button type="button" className={link} onClick={() => setSelected(selected.map(() => false))}>Clear selection</button>
        </div>
        <div className="max-h-60 divide-y divide-border-primary overflow-y-auto">
          {ingredients.map((row, i) => <div key={i}>
            {row.source && row.mealId !== ingredients[i - 1]?.mealId &&
              <p className="break-words pt-3 font-bold text-accent-primary">{row.source}</p>}
            <label className="flex cursor-pointer items-center gap-3 py-3">
            <input type="checkbox" className="size-5 shrink-0 accent-accent-primary" checked={selected[i]}
              onChange={() => setSelected(prev => prev.map((value, j) => i === j ? !value : value))} />
            <span className="mr-auto min-w-0 break-words">{row.name}{row.optional && ' (optional)'}</span>
            <span className="text-right">
              <strong>{amounts.get(i) === 0 ? 'In pantry' : Number((amounts.get(i) ?? quantity(row)).toPrecision(5)) + ' ' + row.unit}</strong>
              {amounts.get(i) < quantity(row) * (1 - 1e-10) &&
                <small className="block text-text-secondary">of {Number(quantity(row).toPrecision(5))} {row.unit}</small>}
            </span>
          </label></div>)}
        </div>
        {!!count && <details className="rounded-xl bg-bg-primary p-3">
          <summary className="cursor-pointer font-semibold">Combined quantities ({count})</summary>
          <p className="my-2 text-text-secondary">Matching items are added together, including any still to buy on your list.</p>
          <ul className="max-h-48 divide-y divide-border-primary overflow-y-auto">
            {preview.totals.map((row, i) => <li key={i} className="flex justify-between gap-2 py-2">
              <span className="min-w-0 break-words">{row.name}</span>
              <strong className="shrink-0">{Number(row.quantity.toPrecision(6))} {row.unit}</strong>
            </li>)}
          </ul>
        </details>}
        {indices.length > maxItems && <p role="alert">Select up to {maxItems} items per list.</p>}
        {error && <p role="alert" className="text-red-300">{error}</p>}
        <button className="w-full rounded-xl bg-accent-primary px-3 py-2 font-bold text-black disabled:opacity-40"
          disabled={!count || indices.length > maxItems || !(existing ? listId : name.trim())}>
          {busy ? 'Adding…' : 'Add selected (' + (count ?? 0) + ')'}
        </button>
      </fieldset>
    </form>}
  </section>;
}
