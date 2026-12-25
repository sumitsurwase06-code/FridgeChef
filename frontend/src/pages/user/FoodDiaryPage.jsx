import { LoadingState, LoadError } from '../../components/common/RequestState';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AppLayout } from '../../layouts/AppLayout';
import { MealForm } from '../../features/nutrition/MealForm';
import { localDay, meals, metrics } from '../../features/nutrition/diary';
import { deleteEntry, getDay } from '../../services/intake';

const accent = 'font-semibold text-accent-primary';
const card = 'ui-card p-4';

function Summary({ totals, remaining, targets }) {
  return <section className="space-y-3">
    <h2 className="text-xl font-bold">Daily intake</h2>
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
      {metrics.map(([key, label, unit]) => {
        const left = remaining[key];
        const goal = targets?.[key];
        return <div key={key} className={card}>
          <h3 className="text-sm text-text-secondary">{label}</h3>
          <p className="my-1 break-words text-lg font-bold tabular-nums">
            {totals[key] == null ? 'Incomplete' : totals[key] + ' ' + unit}
          </p>
          {goal == null ? <span className="text-sm text-text-secondary">No goal set</span> : <>
            <p className="text-xs text-text-secondary">{key === 'sodiumMg' ? 'Limit' : 'Goal'} {goal} {unit}</p>
            {left != null && <p className="text-sm text-accent-primary">{Math.abs(left)} {unit} {left < 0 ? 'over' : 'left'}</p>}
          </>}
        </div>;
      })}
    </div>
    {Object.values(totals).includes(null) && <p className="text-sm text-text-secondary">Incomplete means at least one food is missing that nutrient value.</p>}
  </section>;
}

function Day({ date, refresh }) {
  const [day, setDay] = useState(null);
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState(null);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new window.AbortController();
    getDay(date, controller.signal).then(data => {
      if (!controller.signal.aborted) setDay(data);
    }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [date]);

  async function remove(entry) {
    if (!window.confirm('Delete ' + entry.name + ' from your diary?')) return;
    setRemoving(true);
    try {
      await deleteEntry(entry.id);
      refresh(date);
    } catch {
      setError('Could not delete this entry. Please try again.');
      setRemoving(false);
    }
  }

  if (failed) return <LoadError message="Could not load your diary." retry={() => refresh(date)} />;
  if (!day) return <LoadingState label="Loading diary…" />;
  const form = entry => <MealForm entry={entry} date={date} cancel={() => setEditing(null)} onSaved={refresh} />;
  return <>
    <Summary {...day} />
    <div className="flex flex-wrap items-center gap-4">
      <h2 className="mr-auto text-xl font-bold">Meals</h2>
      <Link className={accent} to="/app/recipes">Browse recipes</Link>
      <button className="rounded-xl bg-accent-primary px-4 py-2 font-bold text-black disabled:opacity-50"
        disabled={!!editing || removing} onClick={() => setEditing('new')}>Add food</button>
    </div>
    {error && <p role="alert">{error}</p>}
    {editing === 'new' && form()}
    {!day.entries.length && !editing && <p className={card}>No meals logged. Add a food label or choose Log meal in a recipe’s Nutrition section.</p>}
    {meals.map(meal => {
      const rows = day.entries.filter(entry => entry.meal === meal);
      return rows.length > 0 && <section className={card} key={meal}>
        <h3 className="mb-2 font-bold capitalize">{meal}</h3>
        {rows.map(entry => <div key={entry.id} className="border-t border-border-primary py-3">
          {editing === entry.id ? form(entry) : <div className="flex flex-wrap items-center gap-4">
            <div className="mr-auto min-w-0 break-words">
              <p className="font-semibold">{entry.name}{entry.aiEstimate && ' (AI estimate)'}</p>
              <p className="text-sm text-text-secondary">{entry.servings} {entry.servings === 1 ? 'serving' : 'servings'} · {entry.consumed.caloriesKcal == null ? 'Energy unavailable' : entry.consumed.caloriesKcal + ' kcal'}</p>
            </div>
            <button className={accent} aria-label={'Edit ' + entry.name} disabled={!!editing || removing} onClick={() => setEditing(entry.id)}>Edit</button>
            <button className="text-red-300" aria-label={'Delete ' + entry.name} disabled={!!editing || removing} onClick={() => remove(entry)}>Delete</button>
          </div>}
        </div>)}
      </section>;
    })}
  </>;
}

export default function FoodDiaryPage() {
  const [params, setParams] = useSearchParams();
  const [revision, setRevision] = useState(0);
  const query = params.get('date');
  const date = /^\d{4}-\d{2}-\d{2}$/.test(query) && Number.isFinite(Date.parse(query))
    && new Date(query).toISOString().slice(0, 10) === query ? query : localDay();
  function refresh(next) {
    if (next !== date) setParams({ date: next });
    setRevision(value => value + 1);
  }
  return <AppLayout title="Food diary" activeItem="nutrition">
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center gap-4">
        <input aria-label="Diary date" type="date" className="rounded-xl border border-border-primary bg-bg-secondary p-3"
          value={date} onChange={event => event.target.value && setParams({ date: event.target.value })} />
        <button className={accent} onClick={() => refresh(localDay())}>Today</button>
        <Link className={'ml-auto ' + accent} to="/app/nutrition">Nutrition goals</Link>
      </div>
      <Day key={date + ':' + revision} date={date} refresh={refresh} />
    </div>
  </AppLayout>;
}
