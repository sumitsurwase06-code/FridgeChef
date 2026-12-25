import { LoadingState, LoadError } from '../../components/common/RequestState';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Plus, Pencil, Sunrise, Sun, Moon, Apple } from 'lucide-react';
import { AppLayout } from '../../layouts/AppLayout';
import { RecipePhoto } from '../../features/recipes/RecipePhoto';
import { PlanShopping } from '../../features/shopping/RecipeShopping';
import { MealEditor } from '../../features/planner/MealEditor';
import { PlanHistory } from '../../features/planner/PlanHistory';
import { PlanGenerator } from '../../features/planner/PlanGenerator';
import { PlannedNutrition } from '../../features/planner/PlannedNutrition';
import { Sparkles, GripVertical } from 'lucide-react';
import { useMealMove } from '../../features/planner/useMealMove';
import { formatDay, monday, shift, validDate } from '../../features/planner/calendar';
import { meals, localDay } from '../../features/nutrition/diary';
import { readPlan } from '../../services/mealPlan';

const icons = { breakfast: Sunrise, lunch: Sun, dinner: Moon, snack: Apple };
const accent = 'font-semibold text-accent-primary';
const panel = 'ui-card p-4';

function Dish({ row, edit, move }) {
  const title = row.recipe?.title ?? 'Unavailable recipe';
  const conflict = row.recipe?.compatibility?.status === 'conflict';
  return <div className="flex min-w-0 items-stretch rounded-xl bg-bg-primary">
    {row.recipe && !conflict && <button {...move.handle(row)}
      aria-label={'Move ' + title + ' for ' + row.meal + ' on ' + row.date}
      aria-describedby="move-help" title="Drag or select to move"
      className="grid w-11 shrink-0 cursor-grab touch-none select-none place-items-center rounded-xl text-text-secondary hover:text-accent-primary active:cursor-grabbing aria-pressed:bg-accent-primary/15 aria-pressed:text-accent-primary">
      <GripVertical size={20} />
    </button>}
    <button disabled={move.busy} onClick={() => { move.cancel(); edit(row); }}
    className="group flex w-full min-w-0 items-center gap-2 sm:gap-3 rounded-xl border border-transparent bg-bg-primary p-2 text-left hover:border-accent-primary/60">
    {row.recipe && <span aria-hidden="true" className="size-11 sm:size-14 shrink-0 overflow-hidden rounded-lg"><RecipePhoto recipe={row.recipe} /></span>}
    <span className="mr-auto min-w-0">
      <span className="sr-only">Edit </span>
      <strong className="block break-words text-sm">{title}</strong>
      <span className="block text-xs capitalize text-text-secondary">{row.meal} · {row.servings} {row.servings === 1 ? 'serving' : 'servings'}</span>
      {row.recipe?.perServing?.caloriesKcal != null && <span className="block text-xs text-text-secondary">{row.recipe.perServing.caloriesKcal} kcal per serving</span>}
      {conflict && <span className="block text-xs font-semibold text-amber-300">Dietary conflict · Review dish</span>}
      <span className="sr-only"> on {row.date}</span>
    </span>
    <Pencil size={15} className="shrink-0 text-text-secondary group-hover:text-accent-primary" />
    </button>
  </div>;
}

function Destination({ move, target, className, children }) {
  const active = move.drag?.target === target;
  const selected = move.drag && !move.drag.point && move.drag.row[move.field] !== target;
  return <section data-meal-drop={target} className={className + (active ? ' outline outline-2 outline-accent-primary bg-accent-primary/10' : '')}>
    {children}
    {selected && <button className="col-span-full rounded-lg bg-accent-primary/10 p-3 font-semibold text-accent-primary"
      onClick={() => move.drop(move.drag.row, target)}>Move to {target}</button>}
  </section>;
}

function Schedule({ start, weekly, openDay, edit, retry }) {
  const [plan, setPlan] = useState(null);
  const move = useMealMove(start, weekly, setPlan);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new window.AbortController();
    readPlan(start, weekly ? 7 : 1, controller.signal).then(data => {
      if (!controller.signal.aborted) setPlan(data);
    }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [start, weekly]);
  if (failed) return <LoadError message="Could not load your plan." retry={retry} />;
  if (!plan) return <LoadingState label="Loading your meals…" />;
  const { entries: rows, filters } = plan;
  const conflicts = rows.filter(row => row.recipe?.compatibility?.status === 'conflict').length;
  const count = new Set(rows.map(row => row.date)).size;
  return <>
    <section className={panel + ' space-y-2 text-sm'}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-bold">Dietary filters</h3>
        <Link className={accent} to="/app/settings">Edit preferences</Link>
      </div>
      {filters ? <div className="flex flex-wrap gap-2 break-words">
        <span className="rounded-lg bg-bg-primary px-3 py-2 capitalize">{filters.dietaryPreference}</span>
        <span className="min-w-0 rounded-lg bg-bg-primary px-3 py-2">Allergies · {filters.allergies.join(', ') || 'None listed'}</span>
        <span className="min-w-0 rounded-lg bg-bg-primary px-3 py-2">Excluded · {filters.excludedIngredients.join(', ') || 'None listed'}</span>
      </div> : <p>No profile saved. Personal restrictions are not applied.</p>}
      {!!conflicts && <p role="alert" className="text-amber-300">{conflicts} {conflicts === 1 ? 'dish conflicts' : 'dishes conflict'} with your current preferences. Review highlighted meals.</p>}
      <p className="text-xs text-text-secondary">Checks use recipe labels and ingredients, including optional items. Verify ingredients and cross-contact risks before cooking.</p>
    </section>
    <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-text-secondary">
      <span>{rows.length} {rows.length === 1 ? 'dish' : 'dishes'} planned{weekly && ' · ' + count + ' of 7 days'}</span>
      <span>{rows.length ? 'Select a dish to edit it.' : 'Add your first dish to start planning.'}</span>
    </div>
    {!!rows.length && <p id="move-help" className="text-sm text-text-secondary">
      Drag the grip to another {weekly ? 'day' : 'meal'}, or select it and choose a destination. Keyboard users can press Enter, use arrow keys and press Enter again. Escape cancels.
    </p>}
    {move.message && <p role="status" className={accent}>{move.message}</p>}
    {move.error && <p role="alert" className="text-amber-300">{move.error} <button className="underline" onClick={retry}>Refresh plan</button></p>}
    {move.drag && (move.drag.point ? <div aria-hidden="true" className="pointer-events-none fixed z-50 max-w-48 truncate rounded-xl bg-accent-primary px-4 py-2 text-sm font-bold text-black shadow-xl"
      style={{ left: Math.max(0, Math.min(window.innerWidth - 200, move.drag.point.x - 80)), top: Math.max(0, move.drag.point.y - 56) }}>
      {move.drag.row.recipe.title} · {move.drag.target ?? 'Cancel'}
    </div> : <div className="sticky top-2 z-10 flex items-center justify-between gap-2 rounded-xl bg-bg-primary p-3 shadow-lg">
      <span role="status">Moving {move.drag.row.recipe.title} to {move.drag.target}</span>
      <button className={accent} onClick={move.cancel}>Cancel move</button>
    </div>)}
    <Link className={'inline-block text-sm ' + accent} to="/app/nutrition">{plan.targets ? 'Edit nutrition goals' : 'Set nutrition goals'}</Link>
    {rows.length > 0 && <PlanShopping key={rows.map(row => row.id + row.date + row.meal).join()} start={start} weekly={weekly} />}
    {!weekly && <PlannedNutrition entries={rows} targets={plan.targets} />}
    <div ref={move.container}>
    {weekly ? <div className="space-y-3">
      {Array.from({ length: 7 }, (_, i) => {
        const date = shift(start, i);
        const entries = rows.filter(row => row.date === date);
        const today = date === localDay();
        return <Destination move={move} target={date} key={date} className={panel + ' grid items-center gap-3 grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[8rem_minmax(0,1fr)_auto] ' + (today ? 'ring-1 ring-accent-primary/60' : '')}>
          <h3><button aria-label={'View ' + date} onClick={() => openDay(date)} className="flex items-center gap-2 text-left hover:underline sm:block">
            <strong className={today ? 'text-accent-primary' : ''}>{today ? 'Today' : formatDay(date, { weekday: 'long' })}</strong>
            <span className="block text-sm text-text-secondary">{formatDay(date, { month: 'short', day: 'numeric' })}</span>
          </button></h3>
          <div className="col-span-2 grid min-w-0 gap-2 sm:col-span-1 xl:grid-cols-2">
            {entries.length ? entries.map(row => <Dish key={row.id} row={row} edit={edit} move={move} />)
              : <p className="text-sm text-text-secondary">No meals planned</p>}
          </div>
          <button aria-label={'Add meal on ' + date} onClick={() => edit({ date, meal: meals.find(meal => !entries.some(row => row.meal === meal)) ?? 'breakfast' })}
            className="col-start-2 row-start-1 flex items-center gap-1 rounded-xl bg-accent-primary/10 p-3 text-sm font-semibold text-accent-primary sm:col-start-3">
            <Plus size={17} />Add
          </button>
          {!!entries.length && <div className="col-span-full min-w-0">
            <PlannedNutrition entries={entries} targets={plan.targets} compact />
          </div>}
        </Destination>;
      })}
    </div> : <div className="grid items-start gap-4 md:grid-cols-2">
      {meals.map(meal => {
        const Icon = icons[meal];
        return <Destination move={move} target={meal} key={meal} className={panel + ' space-y-3'}>
          <h3 className="flex items-center gap-2 font-bold capitalize"><Icon className="text-accent-primary" size={19} />{meal}</h3>
          {rows.filter(row => row.meal === meal).map(row => <Dish key={row.id} row={row} edit={edit} move={move} />)}
          <button onClick={() => edit({ date: start, meal })} className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border-primary p-4 text-sm text-accent-primary hover:border-accent-primary">
            <Plus size={16} />Add {meal}
          </button>
        </Destination>;
      })}
    </div>}
    </div>
  </>;
}

export default function MealPlannerPage() {
  const [params, setParams] = useSearchParams();
  const [editing, setEditing] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [revision, setRevision] = useState(0);
  const [notice, setNotice] = useState('');
  const date = validDate(params.get('date')) ? params.get('date') : localDay();
  const weekly = params.get('view') !== 'day';
  const start = weekly ? monday(date) : date;
  const step = weekly ? 7 : 1;

  function go(next, week = weekly, message = '') {
    if (!validDate(next)) return;
    setNotice(message);
    setParams({ date: next, view: week ? 'week' : 'day' }, { replace: true });
  }
  function refresh() {
    setRevision(value => value + 1);
  }
  function done(next, message) {
    setEditing(null);
    go(next, weekly, message);
    refresh();
  }
  return <AppLayout title="Meal Planner" activeItem="meal-planner">
    <div className="planner mx-auto max-w-5xl space-y-4">
      <div className="grid grid-cols-2 items-center gap-2 sm:flex sm:flex-wrap sm:gap-3">
        <div className="flex rounded-xl bg-bg-secondary p-1">
          {['Day', 'Week'].map(label => <button key={label} aria-pressed={weekly === (label === 'Week')}
            onClick={() => go(date, label === 'Week')} className="min-h-11 flex-1 rounded-lg px-1 py-2 sm:px-5 font-semibold aria-pressed:bg-accent-primary aria-pressed:text-black">{label}</button>)}
        </div>
        <button className={accent + ' p-2 sm:ml-auto'} onClick={() => setHistoryOpen(true)}>Plan history</button>
        <button className="flex min-h-12 items-center justify-center gap-2 rounded-xl max-sm:px-1 max-sm:text-sm border border-accent-primary/50 px-4 py-3 font-semibold text-accent-primary" onClick={() => setGenerating(true)}><Sparkles size={18} />Generate plan</button>
        <button className="flex min-h-12 items-center justify-center gap-2 rounded-xl max-sm:px-1 max-sm:text-sm bg-accent-primary px-4 py-3 font-bold text-black" onClick={() => setEditing({ date, meal: 'breakfast' })}><Plus size={18} />Plan meal</button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex w-full items-center justify-between gap-1 sm:w-auto">
          <button aria-label="Previous period" className="ui-icon" disabled={!validDate(shift(date, -step))} onClick={() => go(shift(date, -step))}><ChevronLeft size={19} /></button>
          <h2 className="text-center font-display text-base font-bold sm:text-lg">{weekly ? formatDay(start, { month: 'short', day: 'numeric' }) + ' – ' + formatDay(shift(start, 6), { dateStyle: 'medium' })
            : formatDay(date, { dateStyle: 'full' })}</h2>
          <button aria-label="Next period" className="ui-icon" disabled={!validDate(shift(date, step))} onClick={() => go(shift(date, step))}><ChevronRight size={19} /></button>
        </div>
        <div className="flex w-full items-center justify-between gap-3 sm:w-auto">
          <button className={accent} onClick={() => go(localDay())}>Today</button>
          <input type="date" aria-label="Planner date" className="ui-field w-auto" value={date}
            onChange={event => go(event.target.value)} />
        </div>
      </div>
      {notice && <p role="status" className={accent}>{notice}</p>}
      {historyOpen && <PlanHistory close={() => setHistoryOpen(false)} copy={row => {
        setHistoryOpen(false);
        setEditing(row);
      }} />}
      <Schedule key={start + weekly + revision} start={start} weekly={weekly} edit={setEditing} openDay={next => go(next, false)} retry={refresh} />
      {editing && <MealEditor entry={editing} close={() => setEditing(null)} done={done}
        regenerate={entry => { setEditing(null); setGenerating(entry); }} />}
      {generating && <PlanGenerator key={start + step} start={start} days={step}
        replacing={generating === true ? null : generating}
        close={() => { setGenerating(false); refresh(); }}
        done={message => { setGenerating(false); done(date, message); }} />}
    </div>
  </AppLayout>;
}
