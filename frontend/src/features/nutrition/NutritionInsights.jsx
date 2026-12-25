import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, Lightbulb } from 'lucide-react';
import { getInsights } from '../../services/intake';
import { metrics } from './diary';

const metric = key => metrics.find(row => row[0] === key);

function Results({ date }) {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new window.AbortController();
    getInsights(date, controller.signal).then(result => {
      if (!controller.signal.aborted) setData(result);
    }).catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    });
    return () => controller.abort();
  }, [date, attempt]);

  if (failed) return <p role="alert">Could not load insights. <button className="text-accent-primary"
    onClick={() => { setFailed(false); setAttempt(attempt + 1); }}>Retry insights</button></p>;
  if (!data) return <p role="status">Checking your diary…</p>;
  const { loggedToday, loggedDays, comparisons, suggestions } = data;
  if (!comparisons.length) return <p>Save a daily goal below to see personalized insights.</p>;
  const sodium = comparisons.find(row => row.key === 'sodiumMg');
  const gaps = comparisons.filter(row => row.key !== 'sodiumMg' && row.remaining > 0)
    .sort((a, b) => b.remaining / b.target - a.remaining / a.target);
  return <div className="space-y-4">
    {sodium?.remaining < 0 && <p role="alert" className="rounded-xl bg-amber-400/10 p-3 text-amber-400">
      Logged sodium is {Math.abs(sodium.remaining)} mg above your saved limit of {sodium.target} mg.
    </p>}
    {!loggedToday ? <Link className="text-accent-primary" to={'/app/nutrition/diary?date=' + date}>
      Log a meal for this day to get recipe suggestions →
    </Link> : gaps.length > 0 && <div>
      <h4 className="font-semibold">Remaining on {date}</h4>
      <div className="mt-2 flex flex-wrap gap-2">{gaps.map(({ key, remaining }) =>
        <span className="rounded-xl bg-bg-primary px-3 py-2" key={key}>{metric(key)[1]} · {remaining} {metric(key)[2]}</span>)}</div>
    </div>}
    <div>
      <h4 className="font-semibold">Last 7 days · {loggedDays} logged</h4>
      {comparisons.map(({ key, days, above, below, average }) => <p key={key} className="mt-1 text-text-secondary">
        {metric(key)[1]} · {days ? <>
          {average} {metric(key)[2]} average · {key === 'sodiumMg' ? above : below} of {days} days {key === 'sodiumMg' ? 'above limit' : 'below goal'}
        </> : 'No known values'}
      </p>)}
      <p className="mt-2 text-xs text-text-secondary">Compared with current goals. Missing values are skipped. Partially logged days count.</p>
    </div>
    {loggedToday && (suggestions.length ? <>
      <h4 className="font-semibold">Recipe ideas · one serving</h4>
      <div className="grid gap-3 sm:grid-cols-3">
        {suggestions.map(row => <Link key={row.id} to={'/app/recipes?search=' + encodeURIComponent(row.title)}
          className="rounded-xl border border-border-primary bg-bg-primary p-3 hover:border-accent-primary">
          <strong className="text-accent-primary">{row.title} ↗</strong>
          <p className="my-2">{metric(row.key)[1]} · {row.amount} {metric(row.key)[2]}</p>
          <p className="text-xs text-text-secondary">{row.pantry}% pantry match</p>
        </Link>)}
      </div>
      <p className="text-xs text-text-secondary">Estimates include optional ingredients. Pantry matches cover required ingredients. Check ingredients and allergens before cooking.</p>
    </> : <p>{comparisons.some(row => row.remaining == null)
      ? 'Some tracked nutrients are incomplete. Recipe suggestions need known values for each saved goal.'
      : !gaps.length ? 'No remaining non-sodium goal to match.'
        : 'No suggested serving fits all your remaining targets.'}</p>)}
  </div>;
}

export function NutritionInsights({ date, revision }) {
  const [open, setOpen] = useState(false);
  return <section className="space-y-4 ui-card p-4 text-sm">
    <h3><button className="flex w-full items-center gap-2 text-base font-bold" aria-expanded={open} onClick={() => setOpen(!open)}>
      <Lightbulb size={20} className="text-accent-primary" />Personalized insights
      <ChevronDown className={'ml-auto ' + (open ? 'rotate-180' : '')} />
    </button></h3>
    {open && <Results key={date + revision} date={date} />}
  </section>;
}
