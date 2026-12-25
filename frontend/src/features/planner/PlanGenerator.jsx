import { useLayoutEffect, useRef, useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import { meals } from '../nutrition/diary';
import { RecipePhoto } from '../recipes/RecipePhoto';
import { previewPlan, applyPlan, replaceMeal } from '../../services/mealPlan';
import { formatDay, shift } from './calendar';
import { PlannedNutrition } from './PlannedNutrition';

export function PlanGenerator({ start, days, close, done, replacing }) {
  const dialog = useRef(null);
  const [excluded, setExcluded] = useState([]);
  const original = replacing ? {
    id: replacing.id, date: replacing.date, meal: replacing.meal,
    servings: replacing.servings, recipeId: replacing.recipeId,
  } : undefined;
  const [result, setResult] = useState(null);
  const [included, setIncluded] = useState([]);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [mode, setMode] = useState('ai');
  const [pantry, setPantry] = useState('prefer');
  useLayoutEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);

  async function submit(event, again = false) {
    event.preventDefault();
    if (busy) return;
    setError('');
    if (result && !again) {
      const entries = result.entries.filter((_, i) => included[i])
        .map(({ date, meal, servings, recipeId }) => ({ date, meal, servings, recipeId }));
      if (!entries.length) return;
      setBusy('Saving…');
      try {
        if (original) {
          await replaceMeal({ start, days, pantry, original, recipeId: entries[0].recipeId });
          done('Dish replaced with ' + result.entries[0].recipe.title + '.');
          return;
        }
        const { added, skipped } = await applyPlan(entries, pantry === 'only' ? { start, days } : undefined);
        done('Meals added: ' + added + (skipped ? '. Skipped ' + skipped + ' occupied or unavailable selections.' : '.'));
      } catch (err) {
        setError(original ? (err.status === 409 ? err.message : 'Could not confirm replacement. Close to refresh the plan.')
          : 'Some meals may already be saved. Retry to fill remaining slots or close to check the plan.');
      }
    } else {
      const form = new window.FormData(again ? event.currentTarget.form : event.currentTarget);
      const selected = original ? [original.meal] : form.getAll('meal');
      const exclude = again ? [...new Set([...excluded, ...result.entries.map(row => row.recipeId)])].slice(-112) : [];
      if (!selected.length) return setError('Choose at least one meal.');
      setBusy('Preparing preview…');
      try {
        const plan = await previewPlan({ start, days, mode, pantry, original, exclude, meals: selected, useGoals: form.has('useGoals'),
          servings: Number(form.get('servings')) || undefined });
        if (plan.entries.length) {
          setExcluded(exclude);
          setIncluded(plan.entries.map(() => true));
          setResult(plan);
          dialog.current.scrollTop = 0;
        } else setError(again ? 'No more alternatives match. Keep this preview or go back to change settings.'
          : plan.reason === 'full' ? 'All selected slots are already planned.'
          : plan.reason === 'insufficient_stock' ? 'No complete pantry matches. Try fewer servings or choose Prefer pantry ingredients.'
          : 'No published recipes match your saved preferences.');
      } catch (err) {
        setError([404, 409].includes(err.status) ? 'This meal changed. Close to refresh your plan.'
          : err.status === 429 ? 'Hourly AI limit reached. Choose local mode or try later.'
          : 'Could not prepare a plan. Try again or choose local mode.');
      }
    }
    setBusy('');
  }

  return <dialog ref={dialog} aria-labelledby="generate-title" onCancel={e => { e.preventDefault(); if (busy !== 'Saving…') close(); }}
    className="ui-dialog w-[min(94vw,36rem)] p-5 text-sm">
    <div className="mb-4 flex items-center justify-between">
      <h2 id="generate-title" className="flex items-center gap-2 text-xl font-bold"><Sparkles className="text-accent-primary" />{original ? 'Replace a dish' : result ? 'Review meals' : 'Generate a plan'}</h2>
      <button aria-label="Close generator" disabled={busy === 'Saving…'} onClick={close}><X /></button>
    </div>
    <form onSubmit={submit}>
      <fieldset className="min-w-0 space-y-4" disabled={!!busy}>
        {original ? <div className="rounded-xl bg-bg-primary p-3">
          <strong>Current dish · {replacing.recipe?.title ?? 'Unavailable recipe'}</strong>
          <p>{original.date} · {original.meal} · {original.servings} {original.servings === 1 ? 'serving' : 'servings'}</p>
          <p className="text-xs text-text-secondary">Uses the saved schedule and servings. Only this dish will change after confirmation.</p>
        </div> : <p>{start}{days === 7 && ' – ' + shift(start, 6)} · Existing meals stay in place.</p>}
        <div hidden={!!result} className="space-y-4">
          {!original && <><div className="grid grid-cols-2 gap-2">{meals.map(meal =>
            <label key={meal} className="flex items-center gap-2 rounded-xl bg-bg-primary p-3 capitalize">
              <input type="checkbox" name="meal" value={meal} defaultChecked={meal !== 'snack'} />{meal}
            </label>)}</div>
          <label className="block">Servings per dish
            <input type="number" name="servings" min="1" max="50" placeholder="Use saved preference" className="mt-1 w-full rounded-xl bg-bg-primary p-3" />
          </label></>}
          <label className="block">Pantry matching
            <select className="mt-1 w-full rounded-xl bg-bg-primary p-3" value={pantry} onChange={e => setPantry(e.target.value)}>
              <option value="prefer">Prefer pantry ingredients</option>
              <option value="only">Pantry only</option>
              <option value="off">Ignore pantry</option>
            </select>
          </label>
          {pantry !== 'off' && <p className="text-xs text-text-secondary">Existing meals in this period get first use of stock. Planning never deducts ingredients.</p>}
          <label className="flex items-center gap-2"><input name="useGoals" type="checkbox" defaultChecked />
            Favor recipes that fit my saved daily nutrition goals
          </label>
          <p className="text-xs text-text-secondary">Uses one serving per dish. Goals guide ranking and may be exceeded.</p>
          <label className="block">Planning method
            <select className="mt-1 w-full rounded-xl bg-bg-primary p-3" value={mode} onChange={e => setMode(e.target.value)}>
              <option value="ai">Gemini AI</option><option value="local">Local preferences</option>
            </select>
          </label>
          <p className="text-text-secondary">Uses your saved cooking time, cuisine and dietary preferences.
            {mode === 'ai' && ' Gemini receives meal types and ranked recipe options. If unavailable, a local preview will be shown.'}</p>
        </div>
        {result && <>
          <p className="font-semibold text-accent-primary">{result.source === 'gemini' ? 'Gemini AI preview'
            : mode === 'ai' ? 'AI unavailable · Local preview' : 'Local preview'}</p>
          <p>{!original && 'Uncheck dishes to leave slots empty. '}Check ingredients and allergens before cooking.</p>
          <p className="text-xs text-text-secondary">{result.goalsApplied ? 'Daily goals influenced recipe ranking.' :
            result.targets ? 'Nutrition goals shown for comparison only.' : 'Set goals in Nutrition to personalize these estimates.'}</p>
          {!!result.unfilled && <p className="text-amber-300">Slots left empty due to insufficient stock: {result.unfilled}</p>}
          {pantry !== 'off' && <p className="text-xs text-text-secondary">Coverage estimates include all preview dishes and exclude optional ingredients.</p>}
          <div className="max-h-[40vh] space-y-2 overflow-y-auto">
            {result.entries.map(({ date, meal, servings, recipe, pantry: match }, i) =>
              <label key={date + meal} className="flex items-center gap-3 rounded-xl bg-bg-primary p-3">
                {!original && <input type="checkbox" checked={included[i]} onChange={() => setIncluded(prev => prev.map((value, index) => i === index ? !value : value))} />}
                <span className="size-12 shrink-0 overflow-hidden rounded-xl"><RecipePhoto thumbnail recipe={recipe} /></span>
                <span className="min-w-0 break-words">
                  <span className="block text-xs capitalize text-text-secondary">{formatDay(date, { weekday: 'short', day: 'numeric', month: 'short' })} · {meal}</span>
                  <strong>{recipe.title}</strong>
                  {recipe.perServing?.caloriesKcal != null && <span className="block text-xs">{recipe.perServing.caloriesKcal} kcal per serving</span>}
                  {match && <span className={'block text-xs ' + (match.ready ? 'text-emerald-300' : 'text-amber-300')}>
                    {match.ready ? 'Ready from pantry' : match.coverage + '% covered · Need ' +
                      match.missing.map(row => row.name + ' ' + row.shortfall + ' ' + row.unit).join(', ')}
                  </span>}
                  <span className="block text-xs text-text-secondary">{recipe.totalMinutes} min · {servings} {servings === 1 ? 'serving' : 'servings'}</span>
                </span>
              </label>)}
          </div>
          <div className="space-y-2" aria-live="polite">
            <h3 className="font-semibold">Existing and selected meals</h3>
            {Array.from({ length: original ? 1 : days }, (_, i) => {
              const date = original?.date ?? shift(start, i);
              const entries = [...result.existing, ...result.entries.filter((_, index) => included[index])]
                .filter(row => row.date === date);
              return <PlannedNutrition key={date} entries={entries} targets={result.targets} date={date} compact />;
            })}
          </div>
        </>}
        {error && <p role="alert" className="text-red-300">{error}</p>}
        <div className="flex flex-wrap justify-end gap-4">
          {result && <button type="button" onClick={() => { setResult(null); setError(''); }}>Back</button>}
          {result && <button type="button" className="font-semibold text-accent-primary" onClick={event => submit(event, true)}>
            {original ? 'Try another' : 'Regenerate preview'}
          </button>}
          <button disabled={!!result && !included.some(Boolean)} className="rounded-xl bg-accent-primary px-4 py-3 font-bold text-black disabled:opacity-50">
            {busy || (original ? (result ? 'Confirm replacement' : 'Preview replacement') : result ? 'Save selected meals' : 'Preview plan')}
          </button>
        </div>
      </fieldset>
    </form>
  </dialog>;
}
