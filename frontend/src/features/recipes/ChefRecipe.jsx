import { ShoppingSelection } from '../shopping/RecipeShopping';
import { importRecipe } from '../../services/shoppingLists';
import { useNavigate } from 'react-router-dom';
import { startChefCooking } from '../../services/cooking';
import { useEffect, useState } from 'react';
import { favoriteRecipe, removeRecipe, savedRecipes, saveRecipe } from '../../services/chef';

const units = ['piece', 'g', 'kg', 'ml', 'l', 'cup', 'tbsp', 'tsp'];
function initialMeasure(item) {
  if (item.quantity && item.unit) return { quantity: item.quantity, unit: item.unit };
  const match = item.amount.trim().toLowerCase().match(/^(\d+(?:\.\d+)?)\s*(pieces?|g|kg|ml|l|cups?|tbsp|tsp)$/);
  return match ? { quantity: Number(match[1]), unit: match[2].replace(/s$/, '') } : { quantity: '', unit: '' };
}

export function ChefRecipe({ recipe, chatId, index, savedRecipeId, onRemove }) {
  const [status, setStatus] = useState('');
  const navigate = useNavigate();
  const [starting, setStarting] = useState(false);
  const [failure, setFailure] = useState('');
  const chefSource = savedRecipeId ? { savedRecipeId } : { chatId, index };
  const [servings, setServings] = useState(recipe.servings);
  const [rows, setRows] = useState(() => recipe.ingredients.map(initialMeasure));
  const [reviewOpen, setReviewOpen] = useState(() => rows.some(row => !row.unit));
  const measures = rows.map(row => ({
    quantity: Number((Number(row.quantity) * servings / recipe.servings).toPrecision(8)), unit: row.unit,
  }));
  const ready = measures.every(({ quantity, unit }) => quantity >= 0.001 && quantity <= 1000000 && units.includes(unit))
    && recipe.ingredients.every(item => item.name.length <= 80);
  function change(i, field, value) {
    setRows(previous => previous.map((row, j) => i === j ? { ...row, [field]: value } : row));
  }
  async function cook() {
    setStarting(true);
    setFailure('');
    try {
      const session = await startChefCooking(ready ? { ...chefSource, measures, servings } : chefSource);
      navigate('/app/cooking/' + session.id);
    } catch (error) {
      if (error.status === 409) return navigate('/app/cooking', { state: { existing: true } });
      setFailure(error.status === 422 ? 'This recipe conflicts with your saved food restrictions.'
        : error.status === 404 ? 'Recipe unavailable. Refresh and try again.'
          : 'Could not confirm the start. Check your current cooking session.');
    } finally {
      setStarting(false);
    }
  }
  const n = recipe.perServing;
  async function update() {
    if (onRemove && !window.confirm('Remove this recipe from Saved Recipes?')) return;
    setStatus('busy');
    try {
      if (onRemove) await onRemove();
      else await saveRecipe(chatId, index);
      setStatus('done');
    } catch {
      setStatus('error');
    }
  }
  return <article className="space-y-4 break-words ui-card p-4">
    <header>
      <p className="text-xs font-semibold text-accent-primary">AI Chef | {recipe.minutes} min | Serves {servings}</p>
      <h3 className="mt-1 text-xl font-bold">{recipe.title}</h3>
    </header>
    <div className="rounded-xl bg-accent-primary/10 p-3 text-sm">
      <p className="mb-1 font-semibold">Estimated per serving</p>
      {n.caloriesKcal} kcal | {n.proteinG} g protein | {n.carbsG} g carbs | {n.fatG} g fat
    </div>
    <label className="flex items-center justify-between gap-2 text-sm">Servings
      <select className="rounded-lg bg-bg-primary px-4 py-2" value={servings}
        disabled={starting || (!ready && servings === recipe.servings)}
        onChange={e => setServings(Number(e.target.value))}>
        {Array.from({ length: 20 }, (_, i) => <option key={i}>{i + 1}</option>)}
      </select>
    </label>
    {servings !== recipe.servings && <p className="text-xs text-amber-200">Ingredients scaled for this session. Instructions and saved copy use the original {recipe.servings} servings.</p>}
    <h4 className="font-semibold">Ingredients</h4>
    <ul>{recipe.ingredients.map((item, i) => <li key={i} className="flex justify-between gap-4 border-b border-border-primary py-2">
      <span className="min-w-0">{item.name}</span><strong className="min-w-0 text-right">{ready ? measures[i].quantity + ' ' + measures[i].unit : item.amount}</strong>
    </li>)}</ul>
    <details className="rounded-xl border border-border-primary p-3" open={reviewOpen} onToggle={e => setReviewOpen(e.currentTarget.open)}>
      <summary className="cursor-pointer font-semibold text-accent-primary">Review quantities</summary>
      <p className="my-2 text-xs">Enter totals for the original {recipe.servings} servings. Changes apply to shopping and this cooking session only.</p>
      {recipe.ingredients.map((item, i) => <div key={i} className="my-3">
        <p className="text-sm">{item.name} ({item.amount})</p>
        <div className="mt-1 flex gap-2">
          <input type="number" aria-label={item.name + ' quantity'} min="0.001" max="1000000" step="any"
            className="min-w-0 flex-1 rounded-lg bg-bg-primary p-2" value={rows[i].quantity}
            onChange={e => change(i, 'quantity', e.target.value)} />
          <select aria-label={item.name + ' unit'} className="rounded-lg bg-bg-primary p-2" value={rows[i].unit}
            onChange={e => change(i, 'unit', e.target.value)}>
            <option value="">Unit</option>{units.map(unit => <option key={unit}>{unit}</option>)}
          </select>
        </div>
      </div>)}
    </details>
    {ready ? <ShoppingSelection title={recipe.title} servings={servings}
      ingredients={recipe.ingredients.map((item, i) => ({ ...item, ...measures[i] }))}
      quantity={row => row.quantity} save={importRecipe} source={{ chefSource, measures }} />
      : <p className="text-sm text-amber-200">Review all amounts for shopping, pantry and diary updates. Enter a positive quantity and unit for each ingredient.</p>}
    <h4 className="font-semibold">Method</h4>
    <ol className="list-decimal space-y-3 pl-6 marker:text-accent-primary">{recipe.steps.map((step, i) => <li key={i}>{step}</li>)}</ol>
    <p className="text-sm text-text-secondary">{recipe.notes}</p>
    <p className="text-xs text-text-secondary">AI-generated. Verify ingredients and allergens before cooking.</p>
    <div className="flex flex-wrap gap-3">
    <button className="rounded-full border border-accent-primary px-4 py-2 text-sm font-bold text-accent-primary"
      disabled={starting || status === 'busy' || (!ready && (servings !== recipe.servings || recipe.ingredients.every(item => item.quantity)))} onClick={cook}>{starting ? 'Starting...' : 'Start cooking'}</button>
    <button disabled={starting || status === 'busy' || status === 'done'} onClick={update}
      className="rounded-full bg-accent-primary px-4 py-2 text-sm font-bold text-black disabled:opacity-70">
      {status === 'busy' ? 'Updating...' : onRemove ? 'Remove recipe' : status === 'done' ? 'Saved to AI Chef recipes' : 'Save recipe'}
    </button>
    </div>
    {failure && <p role="alert">{failure}</p>}
    {status === 'error' && <p role="alert">Could not update saved recipes. Try again.</p>}
  </article>;
}

export function SavedChefRecipes() {
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState(false);
  async function star(id, favorite) {
    setSaving(true);
    setFailure(false);
    try {
      await favoriteRecipe(id, !favorite);
      setPage(1);
      setRefresh(n => n + 1);
    } catch { setFailure(true); }
    finally { setSaving(false); }
  }
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    const controller = new window.AbortController();
    setData(null);
    savedRecipes(page, controller.signal).then(result => {
      if (controller.signal.aborted) return;
      if (!result.items.length && page > 1) setPage(page - 1);
      else setData(result);
    }).catch(() => {
      if (!controller.signal.aborted) setData({ error: true });
    });
    return () => controller.abort();
  }, [page, refresh]);
  if (!data) return <p role="status">Loading AI recipes...</p>;
  if (data.error) return <button onClick={() => setRefresh(v => v + 1)}>Could not load recipes. Retry</button>;
  if (!data.items.length) return <p>Choose Generate recipe in AI Chef, then select Save recipe to keep it here.</p>;
  return <div className="mx-auto max-w-3xl space-y-4">
    {failure && <p role="alert">Could not update favourites. Try again.</p>}
    {data.items.map(({ id, recipe, favorite }) => <div key={id}>
      <button className="mb-1 text-xs text-text-secondary aria-pressed:text-accent-primary"
        aria-pressed={!!favorite} disabled={saving} onClick={() => star(id, favorite)}>
        {favorite ? 'Remove from favourites' : 'Add to favourites'} | {recipe.title}
      </button>
      <details className="rounded-xl border border-border-primary p-3">
      <summary className="cursor-pointer break-words font-semibold">{recipe.title} | {recipe.minutes} min</summary>
      <ChefRecipe recipe={recipe} savedRecipeId={id} onRemove={async () => {
        await removeRecipe(id);
        setRefresh(v => v + 1);
      }} />
    </details></div>)}
    <div className="flex justify-between text-accent-primary">
      {page > 1 && <button onClick={() => setPage(page - 1)}>Newer recipes</button>}
      {data.more && <button onClick={() => setPage(page + 1)}>Older recipes</button>}
    </div>
  </div>;
}
