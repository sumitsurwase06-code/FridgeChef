import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { History, X } from 'lucide-react';
import { clearPlanHistory, readPlanHistory } from '../../services/mealPlan';
import { RecipePhoto } from '../recipes/RecipePhoto';

const link = 'font-semibold text-accent-primary disabled:opacity-40';

function Version({ row, label, copy }) {
  const recipe = row.recipe;
  const conflict = recipe?.compatibility.status === 'conflict';
  return <div className="flex flex-wrap items-center gap-3">
    {recipe && <span className="size-12 overflow-hidden rounded-xl"><RecipePhoto thumbnail recipe={recipe} /></span>}
    <div className="min-w-0 flex-1 basis-36 break-words">
      <p className="text-xs capitalize text-text-secondary">{label} · {row.date} · {row.meal}</p>
      <strong>{row.title ?? 'Unavailable dish'}</strong> · {row.servings} {row.servings === 1 ? 'serving' : 'servings'}
      {recipe && recipe.title !== row.title && <p>Now called {recipe.title}</p>}
    </div>
    {!recipe || conflict ? <span className="text-xs text-amber-300">{recipe ? 'Dietary conflict' : 'Unavailable'}</span>
      : <button className={link} onClick={() => copy(row)}>Plan again</button>}
  </div>;
}

function HistoryList({ page, date, navigate, copy, reset }) {
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const controller = new window.AbortController();
    readPlanHistory(page, date, controller.signal).then(data => {
      if (!controller.signal.aborted) setResult(data);
    }).catch(() => { if (!controller.signal.aborted) setError('Could not load plan history.'); });
    return () => controller.abort();
  }, [page, date]);

  async function clear() {
    if (!window.confirm('Permanently clear all meal plan history for every date? Your scheduled meals will stay.')) return;
    setBusy(true);
    try {
      await clearPlanHistory();
      reset();
    } catch {
      setBusy(false);
      setError('Could not clear history.');
    }
  }

  if (error) return <p role="alert">{error} <button className={link} onClick={() => navigate(page)}>Reload history</button></p>;
  if (!result) return <p role="status">Loading history…</p>;
  return <fieldset disabled={busy} className="min-w-0 space-y-3">
    {!result.events.length && <p>No meal plan changes found.</p>}
    {result.events.map(event => <article key={event.id} className="space-y-3 rounded-2xl bg-bg-primary p-4">
      <header className="flex flex-wrap justify-between gap-2 border-b border-border-primary pb-2">
        <strong className="capitalize text-accent-primary">{event.action}</strong>
        <time className="text-xs text-text-secondary" dateTime={event.createdAt}>{new Date(event.createdAt).toLocaleString()}</time>
      </header>
      {event.before && <Version row={event.before} label={event.after ? 'Before' : 'Removed'} copy={copy} />}
      {event.after && <Version row={event.after} label={event.before ? 'After' : 'Planned'} copy={copy} />}
    </article>)}
    {(page > 1 || result.hasMore) && <div className="flex justify-between">
      <button className={link} disabled={page === 1} onClick={() => navigate(page - 1)}>Newer</button>
      Page {page}
      <button className={link} disabled={!result.hasMore} onClick={() => navigate(page + 1)}>Older</button>
    </div>}
    {!date && !!result.events.length && <button className="py-2 text-red-300" onClick={clear}>Clear plan history</button>}
  </fieldset>;
}

export function PlanHistory({ close, copy }) {
  const dialog = useRef(null);
  const [date, setDate] = useState('');
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  useLayoutEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);
  function navigate(next) {
    setPage(next);
    setRevision(value => value + 1);
    dialog.current.scrollTop = 0;
  }
  function filter(value) {
    setDate(value);
    navigate(1);
  }
  return <dialog ref={dialog} onCancel={close} aria-labelledby="plan-history-heading"
    className="ui-dialog w-[min(94vw,40rem)] space-y-4 p-5 text-sm">
    <header className="flex items-center justify-between">
      <h2 id="plan-history-heading" className="flex items-center gap-2 text-xl font-bold"><History size={20} />Meal plan history</h2>
      <button aria-label="Close history" className="p-2" onClick={close}><X /></button>
    </header>
    <p className="text-text-secondary">Newest changes first. Plan again opens a copy for review before saving.</p>
    <div className="flex flex-wrap items-center gap-3">
      <label>Scheduled date <input className="rounded-xl bg-bg-primary p-2" type="date" value={date}
        onChange={event => filter(event.target.value)} /></label>
      {date && <button className={link} onClick={() => filter('')}>All dates</button>}
    </div>
    <HistoryList key={revision} page={page} date={date} navigate={navigate} copy={copy} reset={() => filter('')} />
  </dialog>;
}
