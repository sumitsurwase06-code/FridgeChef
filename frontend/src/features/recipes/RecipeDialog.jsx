import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, ChevronDown, Clock, Minus, Plus, TriangleAlert, X } from 'lucide-react';
import { RecipePhoto } from './RecipePhoto';
import { recipeDetails, servingMatch, recordActivity } from '../../services/recipeService';
import { Reviews } from './Reviews';
import './recipe-dialog.css';

const status = {
  conflict: 'Conflicts with your preferences',
  no_profile: 'No saved preferences to check',
  no_known_conflict: 'No known conflicts with your preferences',
};

function amount(value, unit) {
  const fraction = value % 1;
  const parts = new Map([[0.125, '⅛'], [0.25, '¼'], [0.375, '⅜'], [0.5, '½'],
    [0.625, '⅝'], [0.75, '¾'], [0.875, '⅞']]);
  const number = parts.has(fraction)
    ? (Math.floor(value) || '') + parts.get(fraction)
    : Number(value.toPrecision(5));
  return number + ' ' + (value > 1 && ['piece', 'cup'].includes(unit) ? unit + 's' : unit);
}

function Restrictions({ recipe, compatibility }) {
  const warning = compatibility.status === 'conflict';
  return <details className="rd-warning" open={warning}>
    <summary>
      <TriangleAlert size={16} />
      <span>{warning ? status.conflict : 'Allergens: ' + (recipe.allergens.join(', ') || 'None listed')}</span>
      <ChevronDown size={16} />
    </summary>
    {warning ? <>
      {compatibility.conflicts.map((entry, i) => <p key={i}>
        {entry.type.replace('_', ' ')} · {entry.name}{entry.term && ' (' + entry.term + ')'}{entry.optional && ' · optional'}
      </p>)}
      <p>Listed allergens: {recipe.allergens.join(', ') || 'None listed'}</p>
    </> : <p>{status[compatibility.status]}</p>}
    <p>Check labels and preparation for allergens and cross-contact.</p>
  </details>;
}

function RecipeBody({ data, initial, onClose, onReview }) {
  const { recipe } = data;
  const [match, setMatch] = useState(initial);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const request = useRef(null);
  const [view, setView] = useState('Ingredients');
  const [openedReviews, setOpenedReviews] = useState(false);
  const [checked, setChecked] = useState([]);
  const [step, setStep] = useState(0);
  const [finishError, setFinishError] = useState(false);
  const content = useRef(null);
  const cooking = view === 'Method';
  const last = step === recipe.steps.length - 1;
  const total = cooking ? recipe.steps.length : recipe.ingredients.length;
  const progress = cooking ? step + 1 : checked.length;

  useEffect(() => () => request.current?.abort(), []);

  async function resize(servings) {
    const controller = new window.AbortController();
    request.current = controller;
    setPending(true);
    setError(false);
    try {
      const updated = await servingMatch(recipe.id, servings, controller.signal);
      if (controller.signal.aborted) return;
      setMatch(updated);
      setChecked([]);
    } catch {
      if (!controller.signal.aborted) setError(true);
    } finally {
      if (!controller.signal.aborted) setPending(false);
    }
  }

  async function finish() {
    setPending(true);
    setFinishError(false);
    try {
      await recordActivity(recipe.id, 'cooked');
      onClose();
    } catch {
      setPending(false);
      setFinishError(true);
    }
  }

  function select(next) {
    if (next === 'Reviews') setOpenedReviews(true);
    setView(next);
    content.current.scrollTop = 0;
  }

  return <>
    <div className="rd-nav" role="group" aria-label="Recipe sections">
      {['Ingredients', 'Still needed', 'Method', 'Reviews'].map(name =>
        <button key={name} aria-pressed={view === name} onClick={() => select(name)}>
          {name}{name === 'Still needed' && <small>{match.missing.length}</small>}
        </button>)}
    </div>
    <div className="rd-scroll" ref={content}>
      <Restrictions {...data} />
      {openedReviews && <div hidden={view !== 'Reviews'}><Reviews id={recipe.id} onChange={onReview} /></div>}
      {view === 'Reviews' ? null : cooking ? <section className="rd-step" aria-live="polite">
        <span>Step {step + 1} of {total}</span>
        <p>{recipe.steps[step]}</p>
        <button disabled={!step} onClick={() => setStep(step - 1)}>Previous step</button>
      </section> : <>
        <div className="rd-tools">
          <div aria-live="polite">
            <h3>{view} for {match.servings} {match.servings === 1 ? 'serving' : 'servings'}</h3>
            <p>{pending ? 'Updating quantities…' : match.matchPercentage + '% pantry match'}</p>
          </div>
          <div className="rd-counter">
            <button aria-label="Decrease servings" disabled={pending || match.servings <= 1} onClick={() => resize(match.servings - 1)}><Minus size={16} /></button>
            {match.servings}
            <button aria-label="Increase servings" disabled={pending || match.servings >= 50} onClick={() => resize(match.servings + 1)}><Plus size={16} /></button>
          </div>
        </div>
        {error && <p role="alert">Couldn’t update servings. Previous quantities are still shown.</p>}
        {view === 'Ingredients' ? recipe.ingredients.map((row, i) =>
          <label className="rd-row" key={i}>
            <input type="checkbox" checked={checked.includes(i)} onChange={() =>
              setChecked(prev => prev.includes(i) ? prev.filter(n => n !== i) : [...prev, i])} />
            <span className="rd-box"><Check size={14} /></span>
            <span>{row.name}{row.optional && ' (optional)'}{row.notes && <small>{row.notes}</small>}</span>
            <strong>{amount(row.quantity * match.servings / recipe.servings, row.unit)}</strong>
          </label>) : match.missing.length ? match.missing.map((row, i) =>
          <div className="rd-row" key={i}>
            <span>{row.name}<small>{row.status === 'incompatible_unit' ? 'Check pantry units' : amount(row.available, row.unit) + ' in pantry'}</small></span>
            <strong>{amount(row.shortfall, row.unit)}</strong>
          </div>) : <p>Your pantry has all required ingredients.</p>}
      </>}
    </div>
    {finishError && <p role="alert" className="px-4 text-red-300">Could not save cooking history. Try Finish again.</p>}
    {view !== 'Reviews' && <footer>
      <div aria-live="polite">{cooking ? 'Step ' + progress + ' of ' + total : progress + ' of ' + total + ' gathered'}
        <div className="rd-track"><div style={{ width: (total ? 100 * progress / total : 0) + '%' }} /></div>
      </div>
      <button disabled={pending} onClick={() => {
        if (!cooking) select('Method');
        else if (last) finish();
        else { setStep(step + 1); content.current.scrollTop = 0; }
      }}>{cooking ? last ? 'Finish' : 'Next step' : step ? 'Resume' : 'Start cooking'} <ArrowRight size={17} /></button>
    </footer>}
  </>;
}

export function RecipeDialog({ item, onClose, bookmark, bookmarkError, onReview }) {
  const dialog = useRef(null);
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [historyError, setHistoryError] = useState(false);
  const { recipe, match } = item;
  useEffect(() => {
    const node = dialog.current;
    const controller = new window.AbortController();
    node.showModal();
    recipeDetails(recipe.id, controller.signal).then(result => {
      if (controller.signal.aborted) return;
      setData(result);
      recordActivity(recipe.id, 'viewed').catch(() => setHistoryError(true));
    }).catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    });
    return () => {
      controller.abort();
      node.close();
    };
  }, [recipe.id]);

  return (
    <dialog ref={dialog} onCancel={onClose} aria-labelledby="recipe-title" className="recipe-dialog">
      <header>
        <span className="rd-photo"><RecipePhoto recipe={recipe} eager /></span>
        <div>
          <p>{[recipe.cuisine, recipe.diet].filter(Boolean).join(' · ')}</p>
          <h2 id="recipe-title">{recipe.title}</h2>
          <span><Clock size={14} /> {recipe.totalMinutes} min · {recipe.difficulty}</span>
        </div>
        {bookmark}
        <button onClick={onClose} aria-label="Close recipe"><X size={19} /></button>
      </header>
      {bookmarkError && <p role="alert" className="px-5 text-sm text-red-300">{bookmarkError}</p>}
      {failed && <p className="p-6" role="alert">Could not load the recipe and compatibility check. Close and reopen to retry.</p>}
      {!failed && !data && <p className="p-6" role="status">Checking your preferences…</p>}
      {historyError && <p role="status" className="px-4 text-sm">Viewing history could not be updated.</p>}
      {data && <RecipeBody data={data} initial={match} onClose={onClose} onReview={onReview} />}
    </dialog>
  );
}
