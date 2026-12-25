import { useState } from 'react';
import { saveEntry } from '../../services/intake';
import { localDay, meals, metrics } from './diary';

const field = 'ui-field mt-1';

export function MealForm({ recipeId, includeOptional, entry, date, onSaved, cancel }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const manual = !recipeId && !entry;

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const form = new window.FormData(event.currentTarget);
    const body = { date: form.get('date'), meal: form.get('meal'), servings: Number(form.get('servings')) };
    if (recipeId) Object.assign(body, { recipeId, includeOptional });
    if (manual) {
      body.name = form.get('name').trim();
      if (!body.name) return setError('Enter a food name.');
      body.perServing = Object.fromEntries(metrics.filter(([key]) => form.get(key) !== '')
        .map(([key]) => [key, Number(form.get(key))]));
    }
    setBusy(true);
    setError('');
    try {
      await saveEntry(body, entry?.id);
      onSaved(body.date);
    } catch {
      setError('Could not save this meal. Check your entries and try again.');
      setBusy(false);
    }
  }

  return <form onSubmit={submit} className="space-y-3 rounded-2xl border border-border-primary bg-surface-primary p-4 text-sm">
    <h3 className="font-bold">{entry ? 'Edit ' + entry.name : manual ? 'Add food from a label' : 'Log servings eaten'}</h3>
    <fieldset disabled={busy} className="grid min-w-0 grid-cols-2 gap-3">
      <label className="col-span-2 min-w-0">Meal date
        <input className={field} type="date" name="date" required defaultValue={entry?.date ?? date} />
      </label>
      <label className="min-w-0">Meal
        <select name="meal" className={field} defaultValue={entry?.meal ?? 'breakfast'}>
          {meals.map(meal => <option key={meal} value={meal}>{meal[0].toUpperCase() + meal.slice(1)}</option>)}
        </select>
      </label>
      <label className="min-w-0">Servings eaten
        <input className={field} type="number" name="servings" min="0.01" max="50" step="0.01" required defaultValue={entry?.servings ?? 1} />
      </label>
      {manual && <>
        <label className="col-span-2">Food name
          <input className={field} name="name" maxLength={120} required />
        </label>
        <p className="col-span-2 text-text-secondary">Enter values for one serving. Energy is required. Leave unknown values blank.</p>
        {metrics.map(([key, label, unit, max]) => <label className="min-w-0" key={key}>{label} ({unit})
          <input type="number" className={field} name={key} min="0" max={max} step="any" required={key === 'caloriesKcal'} />
        </label>)}
      </>}
    </fieldset>
    {error && <p role="alert" className="text-red-300">{error}</p>}
    <div className="flex flex-wrap gap-3">
      <button className="rounded-xl bg-accent-primary px-4 py-2 font-bold text-black disabled:opacity-50" disabled={busy}>
        {busy ? 'Saving…' : entry ? 'Save changes' : 'Save meal'}
      </button>
      <button type="button" disabled={busy} onClick={cancel}>Cancel</button>
    </div>
  </form>;
}

export function LogRecipe({ recipeId, includeOptional }) {
  const [editing, setEditing] = useState(false);
  const [savedDate, setSavedDate] = useState('');
  if (editing) return <MealForm recipeId={recipeId} includeOptional={includeOptional} date={localDay()}
    cancel={() => setEditing(false)} onSaved={date => { setSavedDate(date); setEditing(false); }} />;
  return <div className="flex flex-wrap items-center gap-3">
    <button className="rounded-xl bg-bg-secondary px-4 text-accent-primary" onClick={() => setEditing(true)}>Log meal</button>
    {savedDate && <p role="status">Meal logged. <a className="underline" href={'/app/nutrition/diary?date=' + savedDate}>View diary</a></p>}
  </div>;
}
