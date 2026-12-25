import { LoadingState, LoadError } from '../../components/common/RequestState';
import { EmptyIllustration } from '../../components/common/EmptyState';
import { Card } from '../../components/ui/Card';
import { ChefHistory } from '../../features/cooking/ChefHistory';
import { SavedChefRecipes } from '../../features/recipes/ChefRecipe';
import { Suspense, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowUpRight, Bookmark, Clock, Search, Users } from 'lucide-react';
import { AppLayout } from '../../layouts/AppLayout';
import { CUISINE_CHOICES, DIETARY_OPTIONS } from '../../features/auth/preferenceConstants';
import { lazyView } from '../../routes/lazyView';
import { RecipePhoto } from '../../features/recipes/RecipePhoto';
import { discover, setBookmark, clearHistory } from '../../services/recipeService';

const RecipeDialog = lazyView(() => import('../../features/recipes/RecipeDialog')
  .then(module => ({ default: module.RecipeDialog })));

const tabs = { recommendations: 'For you', matches: 'All recipes', viewed: 'Recently viewed', cooked: 'Cooked', chefHistory: 'AI Chef history' };
const isHistory = mode => mode === 'viewed' || mode === 'cooked' || mode === 'chefHistory';

const field = 'ui-field';
const button = 'ui-button ui-primary';
const reasons = { preferred_cuisine: 'Favorite cuisine', within_skill_level: 'Fits your skill level', protein_source: 'Protein source' };

function Results({ mode, params, changePage, reset, bookmark, open }) {
  const [data, setData] = useState(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new window.AbortController();
    discover(mode, params, controller.signal).then(result => {
      if (!controller.signal.aborted) setData(result);
    }).catch(() => {
      if (!controller.signal.aborted) setData({ failed: true });
    });
    return () => controller.abort();
  }, [mode, params, attempt]);

  if (!data) return <LoadingState cards label="Matching recipes with your pantry…" />;
  if (data.failed) return <LoadError message="Could not load recipes."
    retry={() => { setData(null); setAttempt(attempt + 1); }} />;
  const { page, total, totalPages } = data.pagination;
  if (mode === 'saved' && !total && !Object.keys(params).some(key => key !== 'page')) {
    return <section className="space-y-4 rounded-3xl border border-border-primary p-10 text-center">
      <EmptyIllustration icon={Bookmark} />
      <h2 className="text-xl font-bold">No saved recipes yet</h2>
      <p className="text-text-secondary">Use the bookmark on a recipe to keep it here.</p>
      <Link className={button + ' inline-block'} to="/app/recipes">Explore recipes</Link>
    </section>;
  }
  return <>
    {data.personalized === false && <p>Showing pantry matches. <Link className="underline" to="/app/settings">Set your preferences</Link> for personalized results.</p>}
    <p role="status" className="text-sm text-text-secondary">{total} {total === 1 ? 'recipe' : 'recipes'} · {isHistory(mode) ? 'Private history, newest first' : mode === 'matches' || !data.personalized
      ? 'Ranked by pantry match. Personal restrictions are not applied.'
      : 'Filtered by your preferences. Ready-to-cook recipes come first.'}</p>
    {!data.items.length && <div className="space-y-3 py-8 text-center">
      <EmptyIllustration icon={Search} />
      <h2 className="text-xl font-bold">{isHistory(mode) ? 'No recipes in this history view' : 'No recipes found'}</h2>
      {isHistory(mode) && <p>{mode === 'viewed' ? 'Open a recipe to see it here.' : 'Select Finish on the last cooking step to record a meal.'}</p>}
      <button className={button} onClick={reset}>Clear filters</button>
      <Link className="ml-4 underline" to="/app/settings">Review preferences</Link>
    </div>}
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {data.items.map(item => {
        const { recipe, match, recommendation } = item;
        return <Card as="article" key={recipe.id} className="flex min-w-0 flex-col gap-3 overflow-hidden break-words p-4 sm:p-5 transition-colors hover:border-accent-primary/40">
          <div className="relative -mx-4 -mt-4 sm:-mx-5 sm:-mt-5 mb-1">
            <button className="group block aspect-[16/9] w-full overflow-hidden bg-surface-primary focus-visible:outline-offset-[-4px]"
              aria-label={'Open ' + recipe.title} onClick={() => open(item, data.items.length)}>
              <RecipePhoto recipe={recipe} />
            </button>
            <div className="absolute right-3 top-3 rounded-full shadow-lg">{bookmark(item, data.items.length)}</div>
            <span className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-1.5 rounded-full bg-black/75 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-sm">
              <Clock size={14} /> {recipe.totalMinutes} min
            </span>
          </div>
          <p className="text-xs font-semibold uppercase tracking-wider text-accent-primary">{recipe.cuisine} · {recipe.diet}</p>
          <h2 className="font-display text-xl font-bold">{recipe.title}</h2>
          <div className="flex flex-wrap justify-between gap-1 text-sm">
            {item.rating?.count > 0 && <span className="text-accent-primary">★ {item.rating.average} / 5 ({item.rating.count})</span>}
            {item.activityAt && <time dateTime={item.activityAt} className="text-text-secondary">
              {mode === 'cooked' ? 'Cooked' : 'Viewed'} {new Date(item.activityAt).toLocaleString()}
            </time>}
          </div>
          <p className="flex flex-wrap items-center gap-2 text-sm capitalize text-text-secondary">
            <Users size={15} /> {match.servings} {match.servings === 1 ? 'serving' : 'servings'} · {recipe.difficulty}
          </p>
          <p className="line-clamp-3 text-sm text-text-secondary">{recipe.summary}</p>
          <div className="mt-auto space-y-2 pt-2 text-sm">
            <p className="flex justify-between gap-1 font-semibold"><span>{match.matchPercentage}% pantry match</span>
              <span>{match.matchedCount}/{match.requiredCount}</span></p>
            <div className="h-1.5 overflow-hidden rounded-full bg-surface-primary">
              <div className="h-full bg-accent-primary" style={{ width: match.matchPercentage + '%' }} />
            </div>
            <p>{match.readyToCook ? 'Ready to cook' : 'Need ' + match.missing.slice(0, 3).map(row => row.name).join(', ') +
              (match.missing.length > 3 ? ' +' + (match.missing.length - 3) : '')}</p>
            {recommendation && data.personalized && <p className="text-xs text-text-secondary">
              {['Score ' + recommendation.score + '/100', ...recommendation.reasons.map(key => reasons[key])].filter(Boolean).join(' · ')}
            </p>}
          </div>
          <button onClick={() => open(item, data.items.length)} aria-label={'View recipe for ' + recipe.title}
            className="mt-auto flex min-h-11 items-center justify-between rounded-xl bg-surface-primary p-3 text-sm font-bold hover:text-accent-primary">
            View recipe <ArrowUpRight size={18} />
          </button>
        </Card>;
      })}
    </div>
    {totalPages > 1 && <nav aria-label="Recipe pages" className="flex flex-wrap items-center justify-center gap-3 text-sm">
      <button className={button} disabled={page <= 1} onClick={() => changePage(page - 1)}>Previous</button>
      {page} / {totalPages}
      <button className={button} disabled={page >= totalPages} onClick={() => changePage(page + 1)}>Next</button>
    </nav>}
  </>;
}

export default function RecipesPage({ savedOnly = false }) {
  const [showChef, setShowChef] = useState(false);
  const [mode, setMode] = useState(savedOnly ? 'saved' : 'recommendations');
  const [query] = useSearchParams();
  const initialSearch = !savedOnly && query.get('search')?.trim().slice(0, 120);
  const [params, setParams] = useState(initialSearch ? { search: initialSearch, servings: 1 } : {});
  const [selected, setSelected] = useState(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(null);
  const [changes, setChanges] = useState({});
  const [revision, setRevision] = useState(0);

  async function update(recipe, saved, lastOnPage = false) {
    setPending(true);
    setError('');
    try {
      await setBookmark(recipe.id, saved);
      setChanges(prev => ({ ...prev, [recipe.id]: saved }));
      setNotice({ recipe, saved });
      if (savedOnly) {
        if (!saved && lastOnPage) setParams(prev => ({ ...prev, page: Math.max(1, (prev.page || 1) - 1) }));
        setRevision(value => value + 1);
      }
    } catch {
      setError('Could not update saved recipes. Please try again.');
    } finally {
      setPending(false);
    }
  }

  function bookmark(item, count) {
    const { recipe } = item;
    const saved = changes[recipe.id] ?? Boolean(item.saved);
    const label = saved ? 'Remove ' + recipe.title + ' from saved recipes' : 'Save ' + recipe.title;
    return <button aria-label={label} title={label} aria-pressed={saved} disabled={pending}
      className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-surface-primary text-text-secondary hover:text-accent-primary disabled:opacity-50"
      onClick={() => update(recipe, !saved, count === 1)}>
      <Bookmark size={19} className={saved ? 'fill-current text-accent-primary' : ''} />
    </button>;
  }
  async function clear() {
    if (!window.confirm('Clear viewed, cooked and AI Chef cooking history? Saved recipes and ratings will stay.')) return;
    setPending(true);
    setError('');
    try {
      await clearHistory();
      setParams(prev => ({ ...prev, page: 1 }));
      setRevision(value => value + 1);
    } catch {
      setError('Could not clear history. Please try again.');
    } finally {
      setPending(false);
    }
  }

  function apply(event) {
    event.preventDefault();
    const entries = [...new window.FormData(event.currentTarget)].map(([key, value]) => [key, value.trim()]);
    setParams(Object.fromEntries(entries.filter(([, value]) => value)));
  }
  return <AppLayout title={savedOnly ? 'Saved Recipes' : 'Explore Recipes'} activeItem={savedOnly ? 'saved' : 'recipes'}>
    <div className="space-y-5">
      {savedOnly && <div className="flex flex-wrap gap-3">
        <button aria-pressed={!showChef} className={!showChef ? button : 'px-3'} onClick={() => setShowChef(false)}>Bookmarks</button>
        <button aria-pressed={showChef} className={showChef ? button : 'px-3'} onClick={() => setShowChef(true)}>AI Chef recipes</button>
      </div>}
      {savedOnly && showChef ? <SavedChefRecipes /> : <>
      <Link to="/app/cooking" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-accent-primary">
        <Clock size={16} />Current cooking session
      </Link>
      {!savedOnly && <div className="recipe-tabs grid grid-cols-2 gap-1 rounded-card bg-bg-secondary p-1 sm:flex sm:flex-wrap">
        {Object.keys(tabs).map(key => <button key={key} aria-pressed={mode === key}
          className={mode === key ? button : 'ui-button ui-ghost'}
          onClick={() => { setMode(key); setParams({ ...params, page: 1 }); }}>
          {tabs[key]}
        </button>)}
        {isHistory(mode) && <button disabled={pending} className="ml-auto px-2 py-2 text-sm text-red-300" onClick={clear}>Clear history</button>}
      </div>}
      {mode === 'chefHistory' ? <><ChefHistory key={revision} />{error && <p role="alert">{error}</p>}</> : <>
      <form id="recipe-search" onSubmit={apply} onReset={event => {
        event.currentTarget.elements.namedItem('search').defaultValue = '';
        event.currentTarget.elements.namedItem('servings').defaultValue = '';
        setParams({});
      }}
        className="space-y-3 ui-card p-4">
        <div className="flex gap-2">
          <input type="search" className={field} aria-label="Recipe or ingredient" name="search" maxLength={120} placeholder="Recipe or ingredient" defaultValue={params.search ?? ''} />
          <button className={button + ' flex items-center gap-2 max-sm:px-3'}><Search size={16} /><span className="max-sm:sr-only">Search</span></button>
        </div>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
          <select name="cuisine" className={field} aria-label="Cuisine"><option value="">All cuisines</option>
            {CUISINE_CHOICES.map(name => <option key={name}>{name}</option>)}</select>
          <select name="diet" className={field} aria-label="Diet"><option value="">All diets</option>
            {DIETARY_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
          <select name="difficulty" className={field} aria-label="Difficulty"><option value="">All levels</option>
            {['beginner', 'intermediate', 'advanced'].map(level => <option key={level}>{level}</option>)}</select>
          <input name="maxMinutes" type="number" min="1" max="2880" className={field} placeholder="Max mins" aria-label="Max minutes" />
          <input name="servings" type="number" min="1" max="50" className={field} placeholder="Servings" aria-label="Servings" defaultValue={params.servings ?? ''} />
          <input name="minMatch" type="number" min="0" max="100" className={field} placeholder="Match %" aria-label="Minimum match percentage" />
        </div>
        <div className="flex flex-wrap justify-between text-sm">
          <label className="flex min-h-11 items-center gap-2"><input className="size-6" type="checkbox" name="readyOnly" value="true" />Ready to cook only</label>
          <button type="reset" className="min-h-11 px-1 text-accent-primary">Reset</button>
        </div>
      </form>
      {!selected && (notice || error) && <div className="sticky top-2 z-10 flex items-center gap-3 rounded-xl border border-border-primary bg-surface-primary p-3 text-sm shadow-lg">
        {error ? <span role="alert">{error}</span> : <span role="status" className="break-words">
          {notice.recipe.title} {notice.saved ? 'saved' : 'removed from saved recipes'}
        </span>}
        {notice && !notice.saved && <button disabled={pending} className="font-bold text-accent-primary" onClick={() => update(notice.recipe, true)}>Undo</button>}
        <button className="ml-auto" onClick={() => { setError(''); setNotice(null); }}>Dismiss</button>
      </div>}
      <Results key={mode + revision + JSON.stringify(params)} mode={mode} params={params}
        bookmark={bookmark} open={(item, count) => { setError(''); setSelected({ item, count }); }}
        changePage={page => { setParams({ ...params, page }); document.getElementById('recipe-search').scrollIntoView(); }}
        reset={() => document.getElementById('recipe-search').reset()} />
      {selected && <Suspense fallback={<div role="status" className="fixed inset-x-0 bottom-0 z-50 bg-surface-primary p-4 text-center">Opening recipe...</div>}>
        <RecipeDialog item={selected.item} bookmark={bookmark(selected.item, selected.count)}
        bookmarkError={error} onReview={() => setRevision(value => value + 1)} onClose={() => {
          setSelected(null);
          if (isHistory(mode)) setRevision(value => value + 1);
        }} />
      </Suspense>}
      </>}
      </>}
    </div>
  </AppLayout>;
}
