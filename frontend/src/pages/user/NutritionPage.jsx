import { useUnsavedChanges } from '../../routes/useUnsavedChanges';
import { LoadingState, LoadError } from '../../components/common/RequestState';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calculator, Target, ArrowRight } from 'lucide-react';
import { AppLayout } from '../../layouts/AppLayout';
import { NutritionDashboard } from '../../features/nutrition/NutritionDashboard';
import { Button } from '../../components/ui/Button';
import { getGoals, saveGoals, deleteGoals } from '../../services/nutritionGoals';
import { estimateEnergy, source } from '../../features/nutrition/energy';

const metrics = [
  ['caloriesKcal', 'Energy', 'kcal', 50000], ['proteinG', 'Protein', 'g', 5000],
  ['carbsG', 'Carbohydrates', 'g', 10000], ['fatG', 'Fat', 'g', 5000],
  ['fiberG', 'Fiber', 'g', 1000], ['sodiumMg', 'Sodium limit', 'mg', 100000],
];
const input = 'mt-2 block w-full min-w-0 rounded-xl border border-border-primary bg-surface-primary px-3 py-3 text-base text-text-primary';
const panel = 'min-w-0 ui-card ui-panel';

function Estimator({ apply, disabled }) {
  const [estimate, setEstimate] = useState(null);
  function calculate(event) {
    event.preventDefault();
    const form = new window.FormData(event.currentTarget);
    setEstimate(estimateEnergy({
      sex: form.get('sex'), activity: form.get('activity'), age: Number(form.get('age')),
      height: Number(form.get('height')), weight: Number(form.get('weight')),
    }));
  }
  return <aside className={panel}>
    <h2 className="flex items-center gap-2 text-lg font-bold">
      <Calculator size={20} className="text-accent-primary" />Estimate maintenance energy
    </h2>
    <p className="mt-2 text-sm text-text-secondary">Optional estimate for adults aged 19 and older. Skip this during pregnancy or breastfeeding, or if you need a clinical nutrition plan.</p>
    <form autoComplete="off" onSubmit={calculate} onChange={() => setEstimate(null)} className="mt-5 space-y-4 text-sm">
      <label className="block">Equation
        <select className={input} name="sex" required defaultValue="">
          <option value="" disabled>Select an equation</option>
          <option value="female">Female</option><option value="male">Male</option>
        </select>
      </label>
      <div className="grid grid-cols-2 gap-3">
        {[['age', 'Age (years)', 19, 120], ['height', 'Height (cm)', 100, 250], ['weight', 'Weight (kg)', 30, 400]]
          .map(([key, label, min, max]) => <label key={key} className={key === 'age' ? 'col-span-2' : 'min-w-0'}>
            {label}<input type="number" name={key} required className={input} min={min} max={max} step={key === 'age' ? 1 : 0.1} />
          </label>)}
      </div>
      <label className="block">Activity level
        <select name="activity" className={input} required defaultValue="">
          <option value="" disabled>Select activity level</option>
          <option value="inactive">Inactive</option><option value="low">Low active</option>
          <option value="active">Active</option><option value="very">Very active</option>
        </select>
      </label>
      <Button type="submit" variant="secondary" className="w-full">Calculate estimate</Button>
      {estimate !== null && <div className="rounded-2xl bg-surface-elevated p-4">
        <p role="status" className="mb-3 text-xl font-bold">{estimate} kcal/day</p>
        <Button disabled={disabled} onClick={() => apply(estimate)}>Use as energy goal</Button>
      </div>}
    </form>
    <p className="mt-4 text-xs leading-relaxed text-text-secondary">Your measurements stay in this tab. The estimate uses
      {' '}<a className="inline-flex min-h-11 items-center underline" href={source} target="_blank" rel="noreferrer">Health Canada’s adult equations</a>.
      Your actual needs may differ.</p>
  </aside>;
}

export default function NutritionPage() {
  const [saved, setSaved] = useState(null);
  const [draft, setDraft] = useState({});
  const [loading, setLoading] = useState(true);
  const [retry, setRetry] = useState(0);
  const [failure, setFailure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    const controller = new window.AbortController();
    getGoals(controller.signal).then(targets => {
      if (controller.signal.aborted) return;
      setSaved(targets);
      setDraft(targets ?? {});
      setLoading(false);
    }).catch(() => {
      if (!controller.signal.aborted) { setFailure(true); setLoading(false); }
    });
    return () => controller.abort();
  }, [retry]);

  useUnsavedChanges(metrics.some(([key]) => String(draft[key] ?? '') !== String(saved?.[key] ?? '')));

  function edit(key, value) {
    setMessage('');
    setDraft(prev => ({ ...prev, [key]: value }));
  }

  async function persist(remove) {
    const targets = Object.fromEntries(metrics.filter(([key]) => draft[key] !== '' && draft[key] != null)
      .map(([key]) => [key, Number(draft[key])]));
    if (!remove && !Object.keys(targets).length) return setMessage('Enter at least one target to save.');
    if (remove && !window.confirm('Delete all your saved daily goals?')) return;
    setBusy(true);
    setMessage('');
    try {
      if (remove) await deleteGoals();
      const result = remove ? null : await saveGoals(targets);
      setSaved(result);
      setDraft(result ?? {});
      setMessage(remove ? 'Daily goals deleted.' : 'Daily goals saved.');
    } catch {
      setMessage('Could not update your goals. Check your inputs and try again.');
    } finally {
      setBusy(false);
    }
  }

  return <AppLayout title="Nutrition" activeItem="nutrition">
    <div className="mx-auto max-w-5xl">
      <NutritionDashboard goals={saved} />
      <h2 className="flex items-center gap-3 font-display text-2xl font-bold">
        <Target className="text-accent-primary" />Daily nutrition goals
      </h2>
      <p className="mb-6 mt-2 text-sm text-text-secondary">Choose what you want to track. Compare one serving or a whole recipe with your saved targets.</p>
      {loading ? <LoadingState label="Loading goals…" /> : failure ? (
        <LoadError message="Could not load your goals." retry={() => { setFailure(false); setLoading(true); setRetry(retry + 1); }} />
      ) : <div className="grid items-start gap-5 xl:grid-cols-[1.4fr_1fr]">
        <section className={panel}>
          <h2 className="text-lg font-bold">Your targets</h2>
          <p className="mt-1 text-sm text-text-secondary">Leave a field blank to skip it. Saving replaces your previous targets.</p>
          <form className="mt-5" onSubmit={event => { event.preventDefault(); persist(false); }}>
            <fieldset disabled={busy} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {metrics.map(([key, label, unit, max]) => <label key={key} className="min-w-0 text-sm font-semibold">
                {label} ({unit})
                <input type="number" name={key} className={input} min="0.1" max={max} step="0.1" placeholder="Unset"
                  value={draft[key] ?? ''} onChange={event => edit(key, event.target.value)} />
              </label>)}
            </fieldset>
            <div className="mt-5 flex flex-wrap gap-2">
              <Button type="submit" disabled={busy}>{busy ? 'Updating…' : 'Save goals'}</Button>
              <Button variant="secondary" disabled={busy} onClick={() => { setDraft(saved ?? {}); setMessage(''); }}>Reset changes</Button>
            </div>
          </form>
          <p role="status" className="mt-3 text-sm text-accent-primary">{message}</p>
          {saved && <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-border-primary pt-5 text-sm">
            <Link className="flex min-h-11 items-center gap-2 font-semibold" to="/app/recipes">Compare recipes <ArrowRight size={16} /></Link>
            <button className="text-red-300" disabled={busy} onClick={() => persist(true)}>Delete goals</button>
          </div>}
        </section>
        <Estimator disabled={busy} apply={value => {
          edit('caloriesKcal', value);
          setMessage('Energy updated. Save goals to keep this estimate.');
          document.querySelector('input[name="caloriesKcal"]')?.focus();
        }} />
      </div>}
    </div>
  </AppLayout>;
}
