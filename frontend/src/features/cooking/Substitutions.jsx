import { useEffect, useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { loadSubstitutions } from '../../services/cooking';

const button = 'inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-accent-primary';

function Suggestions({ id, ingredients }) {
  const [results, setResults] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [selected, setSelected] = useState(null);
  useEffect(() => {
    const controller = new window.AbortController();
    loadSubstitutions(id, controller.signal).then(rows => {
      if (!controller.signal.aborted) setResults(rows);
    }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [id, attempt]);

  function refresh() {
    setFailed(false);
    setResults(null);
    setAttempt(value => value + 1);
  }
  if (failed) return <p role="alert">Could not load substitutes. <button className={button} onClick={refresh}>Retry</button></p>;
  if (!results) return <p role="status">Checking pantry and preferences…</p>;
  const choice = results[selected] ?? results.find(row => row.shortfall && row.options.length)
    ?? results.find(row => row.options.length) ?? results[0];
  const original = ingredients[choice.index];
  const amount = value => Number(value.toPrecision(5)) + ' ' + original.unit;
  return <div className="space-y-3 rounded-2xl bg-bg-primary p-3 text-sm">
    <label className="block">Replace ingredient
      <select className="mt-1 block w-full min-w-0 rounded-xl bg-bg-secondary p-3" value={choice.index}
        onChange={event => setSelected(Number(event.target.value))}>
        {results.map(row => <option key={row.index} value={row.index}>
          {ingredients[row.index].name} ({row.options.length})
        </option>)}
      </select>
    </label>
    <p>{choice.shortfall ? 'Missing ' + amount(choice.shortfall) : 'Full amount ' + amount(original.quantity)}</p>
    {!choice.options.length && <p>No matching substitute for this ingredient, unit and preferences.</p>}
    {choice.options.map(option => <div key={option.name} className="space-y-2 border-t border-border-primary pt-3">
      <strong className="block">{option.name} · {amount(option.quantity)}</strong>
      <p className={option.missing ? 'text-amber-200' : 'text-emerald-300'}>
        {!option.missing ? 'Enough in pantry' : option.available ? amount(option.available) + ' on hand · need ' + amount(option.missing) : 'Not in pantry in a compatible unit'}
      </p>
      <p>{option.note}</p>
      {!!option.allergens.length && <p className="font-semibold text-amber-200">Contains {option.allergens.join(', ')}</p>}
    </div>)}
    <p className="text-xs text-text-secondary">Check product labels and allergens. Suggestions are estimates for one swap at a time. Your recipe and pantry stay unchanged.</p>
    <button className={button} onClick={refresh}>Refresh suggestions</button>
  </div>;
}

export function Substitutions({ id, ingredients }) {
  const [open, setOpen] = useState(false);
  if (!ingredients.length) return null;
  return <>
    <button className={button} aria-expanded={open} onClick={() => setOpen(!open)}>
      <ArrowLeftRight size={16} />{open ? 'Hide substitutes' : 'Find substitutes'}
    </button>
    {open && <Suggestions key={id} id={id} ingredients={ingredients} />}
  </>;
}
