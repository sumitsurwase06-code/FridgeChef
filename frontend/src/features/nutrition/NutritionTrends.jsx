import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ChartColumn } from 'lucide-react';
import { getTrends } from '../../services/intake';
import { metrics } from './diary';

const labelDate = date => new Date(date + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

function Chart({ data, metric }) {
  const [selected, setSelected] = useState(data.series.length - 1);
  const scroller = useRef(null);
  useEffect(() => {
    scroller.current.scrollLeft = scroller.current.scrollWidth;
  }, []);
  const [key, label, unit] = metric;
  const target = data.targets?.[key];
  const points = data.series.map(({ date, totals }) => ({
    date, value: totals?.[key], text: !totals ? 'No entries' : totals[key] == null ? 'Incomplete' : totals[key] + ' ' + unit,
  }));
  const values = points.map(point => point.value).filter(value => value != null);
  const average = values.length ? Number((values.reduce((a, b) => a + b, 0) / values.length).toFixed(3)) : null;
  const ceiling = Math.max(target ?? 0, ...values) || 1;
  const active = points[selected];
  const goal = key === 'sodiumMg' ? 'Limit' : 'Goal';
  const above = values.filter(value => value > target).length;

  return <div className="space-y-3 text-sm">
    <div className="flex flex-wrap justify-between gap-2">
      <div>
        <p className="text-text-secondary">Daily average · {values.length} of {points.length} days</p>
        <p className="text-2xl font-bold">{average == null ? 'Unavailable' : average + ' ' + unit}</p>
      </div>
      {target != null && <div>
        <p className="text-text-secondary">{goal} · {target} {unit}</p>
        {!!values.length && <p>{above} {above === 1 ? 'day' : 'days'} above {goal.toLowerCase()}</p>}
      </div>}
    </div>
    <p className="text-xs text-text-secondary">{labelDate(points[0].date)} – {labelDate(points.at(-1).date)} · Select a day to inspect it</p>
    <div ref={scroller} className="overflow-x-auto pb-2">
      <div className="relative flex" style={{ minWidth: points.length * 34 }}>
        {target != null && <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 z-10 border-t border-dashed border-current"
          style={{ top: 144 - 132 * target / ceiling }} />}
        {points.map(({ date, value, text }, i) => <button key={date} aria-pressed={i === selected}
          aria-label={date + ' ' + label + ' ' + text} title={date + ' · ' + text}
          onClick={() => setSelected(i)}
          className="flex-1 rounded-lg px-1 pb-1 text-xs hover:bg-bg-primary focus-visible:outline-offset-[-2px] aria-pressed:bg-accent-primary/10 aria-pressed:text-accent-primary">
          <span className="flex h-36 items-end justify-center">
            {value == null ? <span className="mb-1">{text === 'Incomplete' ? '?' : '–'}</span>
              : <span className="w-3/4 max-w-10 rounded-t-md bg-accent-primary"
                style={{ height: Math.max(2, 132 * value / ceiling) }} />}
          </span>
          <span className="mt-2 block">{date.slice(-2)}</span>
        </button>)}
      </div>
    </div>
    <div className="flex flex-wrap justify-between gap-2">
      <strong aria-live="polite">{labelDate(active.date)} · {active.text}</strong>
      <Link className="font-semibold text-accent-primary" to={'/app/nutrition/diary?date=' + active.date}>Open selected day</Link>
    </div>
    <p className="text-xs text-text-secondary">Averages exclude unlogged days (–) and incomplete values (?). Recorded zeros count.
      {target != null && ' The dashed line shows your current ' + goal.toLowerCase() + '.'}</p>
  </div>;
}

function Range({ end, days, metric }) {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new window.AbortController();
    getTrends(end, days, controller.signal).then(result => {
      if (!controller.signal.aborted) setData(result);
    }).catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    });
    return () => controller.abort();
  }, [end, days, attempt]);
  if (failed) return <p role="alert">Could not load trends. <button className="text-accent-primary"
    onClick={() => { setFailed(false); setAttempt(attempt + 1); }}>Retry trends</button></p>;
  if (!data) return <p role="status">Loading trends…</p>;
  return <Chart data={data} metric={metric} />;
}

export function NutritionTrends({ end, goals }) {
  const [open, setOpen] = useState(false);
  const [days, setDays] = useState(7);
  const [index, setIndex] = useState(0);
  return <section className="min-w-0 ui-card p-4">
    <h3><button aria-expanded={open} onClick={() => setOpen(!open)} className="flex w-full items-center gap-2 font-bold">
      <ChartColumn size={20} className="text-accent-primary" />Nutrition trends
      <ChevronDown className={'ml-auto ' + (open ? 'rotate-180' : '')} />
    </button></h3>
    {open && <>
      <div className="my-4 flex flex-wrap justify-between gap-2">
        <select aria-label="Chart nutrient" className="rounded-xl bg-bg-primary p-2" value={index}
          onChange={event => setIndex(Number(event.target.value))}>
          {metrics.map(([key, label], i) => <option key={key} value={i}>{label}</option>)}
        </select>
        <div className="flex gap-1">
          {[7, 30].map(count => <button key={count} aria-pressed={days === count} onClick={() => setDays(count)}
            className="rounded-xl px-3 py-2 text-sm aria-pressed:bg-accent-primary aria-pressed:text-black">{count} days</button>)}
        </div>
      </div>
      <Range key={end + days + JSON.stringify(goals)} end={end} days={days} metric={metrics[index]} />
    </>}
  </section>;
}
