import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { cookingNutrition, logCookedMeal } from '../../services/cooking';
import { localDay, meals, metrics } from '../nutrition/diary';

const field = 'ui-field mt-1';

export function CompletionMeal({ session }) {
  const [servings, setServings] = useState('1');
  const [optional, setOptional] = useState(false);
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [date, setDate] = useState(() => localDay(new Date(session.endedAt)));
  const [meal, setMeal] = useState('dinner');
  useEffect(() => {
    const controller = new window.AbortController();
    cookingNutrition(session.id, optional, controller.signal).then(data => {
      if (!controller.signal.aborted) setResult(data);
    }).catch(() => {
      if (!controller.signal.aborted) setError('Could not load nutrition.');
    });
    return () => controller.abort();
  }, [session.id, optional, attempt]);

  async function submit(event) {
    event.preventDefault();
    if (busy || !result?.perServing) return;
    setBusy(true);
    try {
      const entry = await logCookedMeal(session.id, { date, meal, servings: Number(servings), includeOptional: optional });
      setResult({ entry });
    } catch {
      setError('Save unconfirmed. Check your diary entry before retrying.');
    } finally {
      setBusy(false);
    }
  }

  const entry = result?.entry;
  const quantity = Number(servings);
  const valid = quantity >= 0.01 && quantity <= session.servings;
  return <section className="mx-auto max-w-xl space-y-3 rounded-2xl bg-bg-primary p-4 text-left text-sm">
    <h3 className="text-lg font-bold">{entry ? 'Saved to food diary' : 'Log your portion'}</h3>
    {error ? <p role="alert">{error} <button className="underline" onClick={() => {
      setError(''); setResult(null); setAttempt(value => value + 1);
    }}>Check again</button></p> : !result ? <p>Loading nutrition…</p> : <>
      {entry && <p>{entry.date} · {entry.meal} · {entry.servings} {entry.servings === 1 ? 'serving' : 'servings'}</p>}
      {!entry && <form onSubmit={submit} id="completion-meal">
        <fieldset disabled={busy} className="grid min-w-0 grid-cols-2 gap-3">
          <label className="col-span-2 min-w-0">Meal date
            <input className={field} type="date" required value={date} onChange={event => setDate(event.target.value)} />
          </label>
          <label className="min-w-0">Meal
            <select className={field} value={meal} onChange={event => setMeal(event.target.value)}>
              {meals.map(value => <option key={value} value={value}>{value[0].toUpperCase() + value.slice(1)}</option>)}
            </select>
          </label>
          <label className="min-w-0">Servings eaten
            <input className={field} type="number" required min="0.01" max={session.servings} step="0.01"
              value={servings} onChange={event => setServings(event.target.value)} />
          </label>
          {session.ingredients.some(row => row.optional) && <label className="col-span-2">
            <input type="checkbox" checked={optional} onChange={event => { setResult(null); setOptional(event.target.checked); }} /> Include optional ingredients
          </label>}
        </fieldset>
      </form>}
      {!entry && !valid ? <p role="alert">Enter 0.01 to {session.servings} servings.</p> :
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {metrics.map(([key, label, unit]) => {
            const value = entry ? entry.consumed[key] : result.perServing[key];
            return <div key={key} className="rounded-xl bg-bg-secondary p-2">
              <dt className="text-xs text-text-secondary">{label}</dt>
              <dd className="font-semibold">{value == null ? 'Unavailable' : Number((value * (entry ? 1 : quantity)).toFixed(3)) + ' ' + unit}</dd>
            </div>;
          })}
        </dl>}
      <p className="text-xs text-text-secondary">{result.estimated || entry?.aiEstimate
        ? 'AI estimate from the original recipe. Nutrition data is incomplete. Edited amounts are not reflected.'
        : 'Estimated from ingredient quantities. Substitutions and pantry deductions do not change these values.'}</p>
      {entry ? <Link className="font-semibold text-accent-primary" to={'/app/nutrition/diary?date=' + entry.date}>View food diary</Link> :
        <button form="completion-meal" className="rounded-xl bg-accent-primary px-4 py-3 font-bold text-black disabled:opacity-50"
          disabled={busy || !valid}>{busy ? 'Saving…' : 'Log to food diary'}</button>}
    </>}
  </section>;
}
