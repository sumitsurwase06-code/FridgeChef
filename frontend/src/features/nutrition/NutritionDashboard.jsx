import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { getDay } from '../../services/intake';
import { NutritionTrends } from './NutritionTrends';
import { NutritionReports } from './NutritionReports';
import { NutritionInsights } from './NutritionInsights';
import { localDay, meals, metrics } from './diary';

function Nutrient({ metric, day }) {
  const [key, label, unit] = metric;
  const amount = day.totals[key];
  const target = day.targets?.[key];
  const left = day.remaining[key];
  const limit = key === 'sodiumMg';
  const energy = key === 'caloriesKcal';
  const percent = left == null ? null : Math.round(amount / target * 100);
  return <div className={'min-w-0 rounded-2xl border p-4 ' + (energy
    ? 'border-accent-primary/40 bg-accent-primary/5' : 'border-border-primary bg-bg-secondary')}>
    <div className="flex flex-wrap justify-between gap-1 text-sm">
      <h3 className="font-semibold">{label}</h3>
      {percent != null && <span className="text-text-secondary">{percent}%{limit && ' of limit'}</span>}
    </div>
    <p className="my-2 break-words text-xl font-bold tabular-nums">
      {amount == null ? 'Incomplete' : amount + ' ' + unit}
      {target != null && <span className="text-sm font-normal text-text-secondary"> / {target} {unit}</span>}
    </p>
    {left != null && <progress aria-label={label + (limit ? ' limit' : ' goal')}
      className="mb-2 block h-2 w-full accent-accent-primary" value={Math.min(amount, target)} max={target} />}
    <p className={'text-sm ' + (left < 0 ? 'text-amber-400' : 'text-text-secondary')}>
      {amount == null ? 'Missing food data' : target == null ? 'No goal set'
        : left === 0 ? (limit ? 'At limit' : 'Goal reached')
          : Math.abs(left) + ' ' + unit + (left < 0 ? ' over' : ' left')}
    </p>
  </div>;
}

function Overview({ date }) {
  const [day, setDay] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new window.AbortController();
    getDay(date, controller.signal).then(result => {
      if (!controller.signal.aborted) setDay(result);
    }).catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    });
    return () => controller.abort();
  }, [date, attempt]);

  if (failed) return <p role="alert">Could not load intake. <button className="text-accent-primary"
    onClick={() => { setFailed(false); setAttempt(attempt + 1); }}>Retry dashboard</button></p>;
  if (!day) return <p role="status">Loading intake…</p>;
  return <>
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
      {metrics.map(metric => <Nutrient key={metric[0]} metric={metric} day={day} />)}
    </div>
    {!day.targets && <p className="text-sm text-text-secondary">Set goals below to see your daily progress.</p>}
    {day.entries.length ? <section className="rounded-2xl border border-border-primary p-4">
      <h3 className="mb-3 font-bold">Energy by meal</h3>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {meals.map(meal => {
          const rows = day.entries.filter(entry => entry.meal === meal);
          const total = rows.reduce((sum, row) => sum + row.consumed.caloriesKcal, 0);
          return <div key={meal}>
            <p className="text-sm capitalize text-text-secondary">{meal}</p>
            <p className="font-semibold">{!rows.length ? 'No entries'
              : rows.some(row => row.consumed.caloriesKcal == null) ? 'Incomplete'
                : Number(total.toFixed(3)) + ' kcal'}</p>
          </div>;
        })}
      </div>
    </section> : <p className="text-sm text-text-secondary">No food logged for this day. Open the diary to add your first meal.</p>}
  </>;
}

export function NutritionDashboard({ goals }) {
  const [selected, setSelected] = useState(null);
  const [today, setToday] = useState(localDay);
  useEffect(() => {
    const timer = window.setInterval(() => setToday(localDay()), 30000);
    return () => window.clearInterval(timer);
  }, []);
  const date = selected ?? today;
  const current = new Date(date + 'T12:00:00');
  function move(offset) {
    const next = new Date(current);
    next.setDate(next.getDate() + offset);
    setSelected(localDay(next));
  }
  return <section aria-label="Nutrition dashboard" className="mb-8 space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="font-display text-2xl font-bold">Daily overview</h2>
      <Link className="rounded-xl bg-accent-primary px-5 py-3 font-bold text-black"
        to={'/app/nutrition/diary?date=' + date}>Food diary</Link>
    </div>
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <button className="p-2" aria-label="Previous day" onClick={() => move(-1)}><ChevronLeft size={18} /></button>
      <time dateTime={date}>{current.toLocaleDateString(undefined, { dateStyle: 'medium' })}</time>
      <button className="p-2" aria-label="Next day" onClick={() => move(1)}><ChevronRight size={18} /></button>
      <button className="font-semibold text-accent-primary" onClick={() => setSelected(null)}>Today</button>
    </div>
    <Overview date={date} key={date + JSON.stringify(goals)} />
    <NutritionInsights date={date} revision={JSON.stringify(goals)} />
    <NutritionTrends end={date} goals={goals} />
    <NutritionReports date={date} goals={goals} />
  </section>;
}
