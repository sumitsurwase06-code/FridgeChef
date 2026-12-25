import { useEditorClose } from '../../routes/useUnsavedChanges';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { X, Trash2 } from 'lucide-react';
import { discover } from '../../services/recipeService';
import { removePlanEntry, savePlanEntry } from '../../services/mealPlan';
import { meals } from '../nutrition/diary';
import { RecipePhoto } from '../recipes/RecipePhoto';

const field = 'ui-field mt-1';
const link = 'font-semibold text-accent-primary disabled:opacity-40';

function Picker({ choose }) {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [saved, setSaved] = useState(false);
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new window.AbortController();
    const timer = window.setTimeout(() => {
      const params = { page, compatibleOnly: true, ...(search.trim() && { search: search.trim() }) };
      discover(saved ? 'saved' : 'matches', params, controller.signal).then(data => {
        if (!controller.signal.aborted) setResult(data);
      }).catch(() => { if (!controller.signal.aborted) setResult({ failed: true }); });
    }, 250);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [page, saved, search, attempt]);

  function changePage(next) {
    setResult(null);
    setPage(next);
  }
  return <div className="space-y-3">
    <p className="text-xs text-text-secondary">Recipes with known conflicts against saved dietary preferences are hidden.</p>
    <input type="search" aria-label="Find a recipe" placeholder="Search recipes or ingredients" className={field}
      value={search} maxLength={120} onChange={event => { setSearch(event.target.value); changePage(1); }} />
    <label className="flex items-center gap-2"><input type="checkbox" checked={saved}
      onChange={() => { setSaved(!saved); changePage(1); }} />Saved recipes only</label>
    {!result ? <p role="status">Finding recipes…</p> : result.failed ? <p role="alert">Could not load recipes.{' '}
      <button type="button" className={link} onClick={() => { setResult(null); setAttempt(attempt + 1); }}>Retry</button></p>
      : !result.items.length ? <p>No matching dishes. Check your search, saved recipes and dietary settings.</p> : <>
        <div key={page} className="max-h-[32vh] space-y-1 overflow-y-auto">
          {result.items.map(({ recipe }) => <button type="button" key={recipe.id} aria-label={'Choose ' + recipe.title} onClick={() => choose(recipe)}
            className="flex w-full items-center gap-3 rounded-xl p-2 text-left hover:bg-bg-primary focus-visible:bg-bg-primary">
            <span className="size-12 shrink-0 overflow-hidden rounded-xl"><RecipePhoto thumbnail recipe={recipe} /></span>
            <span className="min-w-0 break-words font-semibold">{recipe.title}<span className="block text-xs font-normal text-text-secondary">{recipe.totalMinutes} min · {recipe.cuisine}</span></span>
          </button>)}
        </div>
        {result.pagination.totalPages > 1 && <div className="flex justify-between">
          <button type="button" className={link} disabled={page === 1} onClick={() => changePage(page - 1)}>Previous</button>
          {page} / {result.pagination.totalPages}
          <button type="button" className={link} disabled={page >= result.pagination.totalPages} onClick={() => changePage(page + 1)}>Next</button>
        </div>}
      </>}
  </div>;
}

export function MealEditor({ entry, close, done, regenerate }) {
  const dialog = useRef(null);
  const [recipe, setRecipe] = useState(entry.recipe && { ...entry.recipe, id: entry.recipeId });
  const requestClose = useEditorClose(dialog, close, recipe?.id !== (entry.recipeId ?? undefined));
  const conflicts = recipe?.compatibility?.conflicts ?? [];
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useLayoutEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);

  async function commit(body) {
    if (busy || (!body && !window.confirm('Remove this dish from the meal plan?'))) return;
    setBusy(true);
    setError('');
    try {
      if (body) await savePlanEntry(body, entry.id);
      else await removePlanEntry(entry.id);
      done(body?.date ?? entry.date, !body ? 'Dish removed.' : entry.id ? 'Meal updated.' : 'Meal scheduled.');
    } catch (err) {
      setBusy(false);
      setError(err.code === 'MEAL_RESTRICTION_CONFLICT' ? err.message
        : err.status === 409 ? 'Already planned for this meal. Edit its servings instead.'
        : err.status === 404 ? 'This dish is unavailable. Close and refresh your plan.'
          : 'Could not update the plan. Check your connection and try again.');
    }
  }

  function submit(event) {
    event.preventDefault();
    if (!recipe || conflicts.length) return;
    const form = new window.FormData(event.currentTarget);
    commit({ date: form.get('date'), meal: form.get('meal'), servings: Number(form.get('servings')), recipeId: recipe.id });
  }

  return <dialog ref={dialog} aria-labelledby="meal-editor-title" onCancel={event => { event.preventDefault(); if (!busy) requestClose(); }}
    className="ui-dialog w-[min(94vw,32rem)] p-5 text-sm">
    <form onSubmit={submit}>
      <fieldset className="min-w-0 space-y-4" disabled={busy}>
        <div className="flex items-center justify-between">
          <h2 id="meal-editor-title" className="text-xl font-bold">{entry.id ? 'Edit planned meal' : 'Plan a meal'}</h2>
          <button type="button" className="p-2" aria-label="Close meal editor" onClick={requestClose}><X size={20} /></button>
        </div>
        <label className="block">Planned date<input className={field} type="date" name="date" required min="0001-01-01" max="9999-12-26" defaultValue={entry.date} /></label>
        <div className="grid grid-cols-2 gap-3">
          <label className="min-w-0">Meal<select className={field} name="meal" defaultValue={entry.meal}>
            {meals.map(meal => <option key={meal} value={meal}>{meal[0].toUpperCase() + meal.slice(1)}</option>)}
          </select></label>
          <label className="min-w-0">Servings<input className={field} name="servings" type="number" min="1" max="50" required defaultValue={entry.servings ?? 1} /></label>
        </div>
        {recipe ? <div className="flex items-center gap-3 rounded-xl bg-bg-primary p-3">
          <span className="size-14 shrink-0 overflow-hidden rounded-xl"><RecipePhoto thumbnail recipe={recipe} /></span>
          <strong className="mr-auto min-w-0 break-words">{recipe.title}</strong>
          <button className={link} type="button" onClick={() => { setRecipe(null); setError(''); }}>Change</button>
        </div> : <Picker choose={setRecipe} />}
        {!!conflicts.length && <div role="alert" className="rounded-xl bg-amber-400/10 p-3 text-amber-300">
          <strong>Change or remove this dish</strong>
          <ul className="mt-1 list-disc pl-4">
            {conflicts.map(({ type, name, optional }, index) => <li key={index}>
              {{ allergy: 'Allergy', excluded_ingredient: 'Excluded ingredient', diet: 'Diet' }[type]} · {name}{optional && ' (optional)'}
            </li>)}
          </ul>
        </div>}
        {entry.id && <button type="button" className="w-full rounded-xl border border-accent-primary/40 p-3 font-semibold text-accent-primary"
          onClick={() => regenerate(entry)}>Regenerate saved dish</button>}
        <p className="text-xs text-text-secondary">Planning leaves your pantry and food diary unchanged. Check ingredients and allergens before cooking.</p>
        {error && <p role="alert" className="text-red-300">{error}</p>}
        <div className="flex flex-wrap items-center justify-end gap-4">
          {entry.id && <button type="button" className="mr-auto flex items-center gap-1 text-red-300" onClick={() => commit(null)}><Trash2 size={16} />Remove</button>}
          <button type="button" onClick={requestClose}>Cancel</button>
          <button disabled={!recipe || !!conflicts.length} className="rounded-xl bg-accent-primary px-4 py-3 font-bold text-black disabled:opacity-40">
            {busy ? 'Saving…' : entry.id ? 'Save changes' : 'Schedule meal'}
          </button>
        </div>
      </fieldset>
    </form>
  </dialog>;
}
