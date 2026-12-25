import { useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { getNutrition } from '../../services/recipeService';
import { LogRecipe } from '../nutrition/MealForm';

const metrics = [
  ['caloriesKcal', 'Energy', 'kcal'], ['proteinG', 'Protein', 'g'],
  ['carbsG', 'Carbs', 'g'], ['fatG', 'Fat', 'g'],
  ['fiberG', 'Fiber', 'g'], ['sodiumMg', 'Sodium', 'mg'],
];
const format = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });
const display = value => value > 0 && value < 0.01 ? '<0.01' : format.format(value);

const macros = [
  ['protein', 'Protein', 'bg-emerald-400'],
  ['carbs', 'Carbs', 'bg-amber-300'],
  ['fat', 'Fat', 'bg-sky-400'],
];

function MacroChart({ shares }) {
  if (!shares) return <p className="text-text-secondary">Macro split unavailable for missing or zero macro energy.</p>;
  return <figure className="space-y-2 rounded-xl bg-bg-secondary p-3">
    <figcaption className="font-semibold">Estimated energy by macro</figcaption>
    <div aria-hidden="true" className="flex h-3 overflow-hidden rounded-full">
      {macros.map(([key, , color]) => <span key={key} className={color} style={{ width: shares[key] + '%' }} />)}
    </div>
    <ul className="flex flex-wrap justify-between gap-2 text-xs">
      {macros.map(([key, label, color]) => <li key={key} className="flex items-center gap-1">
        <span aria-hidden="true" className={'h-2 w-2 rounded-full ' + color} />
        {label} {shares[key]}%
      </li>)}
    </ul>
  </figure>;
}

function Totals({ id, servings, includeOptional, single }) {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new window.AbortController();
    getNutrition(id, servings, includeOptional, controller.signal).then(result => {
      if (!controller.signal.aborted) setData(result);
    }).catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    });
    return () => controller.abort();
  }, [id, servings, includeOptional, attempt]);

  if (failed) return <p role="alert">Couldn't load nutrition. <button className="text-accent-primary"
    onClick={() => { setFailed(false); setAttempt(attempt + 1); }}>Retry</button></p>;
  if (!data) return <p role="status">Calculating nutrition…</p>;
  const missing = data.ingredients.filter(row => row.issue);
  const values = single ? data.perServing : data.totals;
  return <>
    <dl aria-live="polite" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {metrics.map(([key, label, unit]) => <div key={key} className="rounded-xl bg-bg-secondary p-2">
        <dt className="text-xs text-text-secondary">{label}</dt>
        <dd className="font-semibold tabular-nums">{values[key] === null
          ? 'Unavailable' : display(values[key]) + ' ' + unit}</dd>
        {data.dailyTargets?.[key] && values[key] != null && <dd className="text-xs text-accent-primary">
          {display(100 * values[key] / data.dailyTargets[key])}% of daily {key === 'sodiumMg' ? 'limit' : 'target'}
        </dd>}
      </div>)}
    </dl>
    <MacroChart shares={data.macroPercentages} />
    <LogRecipe recipeId={id} includeOptional={includeOptional} />
    {missing.map((row, i) => <p className="text-amber-200" key={i}>{row.name} · {
      row.issue === 'unknown_weight' ? 'No weight for this unit' : 'No nutrition reference'}</p>)}
    {data.unavailable.length > 0 && <p>Unavailable values have missing ingredient data.</p>}
    <p className="text-xs text-text-secondary">Estimates use reference foods and typical portion weights. Actual values vary.</p>
    <details>
      <summary className="cursor-pointer text-accent-primary">Ingredient weights and calories</summary>
      {data.ingredients.map((row, i) => {
        const grams = single ? row.perServing.grams : row.weight?.grams;
        const calories = single ? row.perServing.caloriesKcal : row.nutrients.caloriesKcal;
        return <div key={i} className="flex justify-between gap-2 border-t border-border-primary py-2">
          <span>{row.name}{grams != null && ' · ' + display(grams) + ' g'}
            {row.weight && row.weight.basis !== 'mass' && ' (est.)'}</span>
          <span className="shrink-0">{calories === null ? '—' : display(calories) + ' kcal'}</span>
        </div>;
      })}
    </details>
  </>;
}

export function RecipeNutrition({ recipe, servings }) {
  const [open, setOpen] = useState(false);
  const [includeOptional, setIncludeOptional] = useState(true);
  const [single, setSingle] = useState(true);
  return <section className="mb-3 rounded-2xl bg-surface-elevated px-3 text-sm">
    <button className="w-full py-2" aria-expanded={open} onClick={() => setOpen(!open)}>
      <span className="mr-auto">Nutrition</span>
      <ChevronDown size={16} className={open ? 'rotate-180' : ''} />
    </button>
    {open && <div className="space-y-3 pb-3">
      <div role="group" aria-label="Nutrition portion" className="grid grid-cols-2 rounded-xl bg-bg-secondary p-1">
        {[true, false].map(option => <button key={String(option)} type="button" aria-pressed={single === option}
          className={single === option ? 'rounded-lg bg-accent-primary text-black' : 'rounded-lg text-text-secondary'}
          onClick={() => setSingle(option)}>{option ? 'Per serving' : 'Whole recipe'}</button>)}
      </div>
      <p>{servings === 1 ? 'This recipe makes one serving' : single
        ? '1 of ' + servings + ' equal portions' : 'Totals for ' + servings + ' servings'}</p>
      {recipe.ingredients.some(row => row.optional) && <label className="flex items-center gap-2">
        <input type="checkbox" checked={includeOptional} onChange={e => setIncludeOptional(e.target.checked)} />
        Include optional ingredients
      </label>}
      <Totals key={servings + '-' + includeOptional} id={recipe.id} servings={servings} includeOptional={includeOptional} single={single} />
    </div>}
  </section>;
}
