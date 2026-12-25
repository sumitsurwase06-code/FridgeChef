import { LoadingState, LoadError } from '../components/common/RequestState';
import { useEffect, useState } from 'react';
import { Activity, ChefHat, CookingPot, RefreshCw, ScanLine, Users } from 'lucide-react';
import { apiClient } from '../services/apiClient';

const panel = 'min-w-0 ui-card p-5';
const muted = 'text-sm text-text-secondary';
const number = value => (value ?? 0).toLocaleString();
const stamp = value => new Date(value).toLocaleString();
const dateLabel = date => new Date(date + 'T00:00:00Z').toLocaleDateString(undefined,
  { day: 'numeric', month: 'short', timeZone: 'UTC' });

function Metric({ icon: Icon, label, value, children }) {
  return <section className={panel}>
    <div className="flex items-center justify-between gap-2">
      <h3 className={muted}>{label}</h3><Icon size={20} className="shrink-0 text-accent-primary" />
    </div>
    <p className="my-2 break-words text-3xl font-bold tabular-nums">{number(value)}</p>
    <p className={muted}>{children}</p>
  </section>;
}

function Registrations({ rows }) {
  const [days, setDays] = useState(7);
  const [selected, setSelected] = useState(null);
  const points = rows.slice(-days);
  const max = Math.max(1, ...points.map(row => row.count));
  const total = points.reduce((sum, row) => sum + row.count, 0);
  const current = points.find(row => row.date === selected) ?? points.at(-1);
  return <section className={panel}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h3 className="text-lg font-bold">Registrations</h3>
      <div className="rounded-xl bg-bg-primary p-1">
        {[7, 30].map(n => <button key={n} aria-pressed={days === n}
          className="rounded-lg px-3 py-2 text-xs font-semibold aria-pressed:bg-accent-primary aria-pressed:text-black"
          onClick={() => { setDays(n); setSelected(null); }}>{n} days</button>)}
      </div>
    </div>
    <div className="my-4 flex flex-wrap justify-between gap-2 text-sm">
      <strong>{number(total)} new accounts</strong>
      <span aria-live="polite" className="text-text-secondary">{dateLabel(current.date)} UTC | {number(current.count)}</span>
    </div>
    <div className="flex h-36 gap-0.5 border-b border-border-primary sm:gap-1">
      {points.map(row => <button key={row.date} className="flex min-w-0 flex-1 items-end justify-center"
        aria-label={row.date + ' UTC, ' + row.count + ' registrations'} aria-pressed={current.date === row.date}
        onFocus={() => setSelected(row.date)} onMouseEnter={() => setSelected(row.date)} onClick={() => setSelected(row.date)}>
        <span style={{ height: row.count ? Math.max(3, 100 * row.count / max) + '%' : '2px' }}
          className={'w-full max-w-12 rounded-t-md bg-accent-primary ' + (current.date === row.date ? '' : 'opacity-50')} />
      </button>)}
    </div>
    <div className="mt-2 flex justify-between text-xs text-text-secondary">
      <span>{dateLabel(points[0].date)}</span><span>{dateLabel(points.at(-1).date)}</span>
    </div>
  </section>;
}

function Stats({ title, rows }) {
  return <section className={panel}>
    <h3 className="mb-3 text-lg font-bold">{title}</h3>
    <dl className="divide-y divide-border-primary">
      {rows.map(([label, value]) => <div key={label} className="flex flex-wrap justify-between gap-2 py-2 text-sm">
        <dt className="text-text-secondary">{label}</dt><dd className="font-semibold tabular-nums">{value}</dd>
      </div>)}
    </dl>
  </section>;
}

export function AdminOverview({ setAccess }) {
  const [data, setData] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState('loading');
  useEffect(() => {
    const controller = new window.AbortController();
    apiClient.get('/admin/overview', { signal: controller.signal }).then(response => {
      if (controller.signal.aborted) return;
      setData(response.data.data);
      setStatus('ready');
    }).catch(error => {
      if (controller.signal.aborted) return;
      if (error.status === 403 || error.status === 401) setAccess('denied');
      else setStatus('failed');
    });
    return () => controller.abort();
  }, [attempt, setAccess]);
  const refresh = () => { setStatus('loading'); setAttempt(n => n + 1); };
  if (!data) return status === 'loading' ? <LoadingState label="Loading overview..." />
    : <LoadError message="Could not load overview." retry={refresh} />;
  const { accounts, recipes, cooking, runtime: { ai, api, since }, health } = data;
  const cost = ai.estimatedUsd == null ? 'Unavailable' : ai.estimatedUsd.toLocaleString('en-US',
    { style: 'currency', currency: 'USD', maximumFractionDigits: 8 });
  return <>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="font-display text-2xl font-bold sm:text-3xl">Platform overview</h2>
        <p className={muted}>Updated {stamp(data.generatedAt)}</p></div>
      <button className="flex items-center gap-2 rounded-xl border border-border-primary px-4 py-3 text-sm font-bold hover:text-accent-primary"
        onClick={refresh} disabled={status === 'loading'}>
        <RefreshCw size={16} className={status === 'loading' ? 'animate-spin' : ''} />Refresh overview
      </button>
    </div>
    {status === 'failed' && <p role="alert" className="text-amber-300">Refresh failed. Showing the previous snapshot.</p>}
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Metric icon={Users} label="Registered users" value={accounts.total}>{number(accounts.active)} active | {number(accounts.disabled)} disabled</Metric>
      <Metric icon={CookingPot} label="Catalog recipes" value={recipes.total}>{number(recipes.published)} published | {number(data.savedAI)} saved AI copies</Metric>
      <Metric icon={ScanLine} label="Ingredient scans" value={data.scans}>{number(data.ingredients)} nutrition records | {number(data.batches)} stocked batches</Metric>
      <Metric icon={ChefHat} label="Cooking sessions" value={cooking.total}>{number(cooking.completed)} completed | {number(cooking.active)} active | {number(cooking.paused)} paused</Metric>
    </div>
    <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
      <Registrations rows={data.registrations} />
      <Stats title="System health" rows={[
        ['API', 'Reachable'], ['MongoDB', health.database ? 'Connected' : 'Disconnected'],
        ['Gemini key', health.geminiConfigured ? 'Configured' : 'Missing'],
        ['Signed in over 7 days', number(data.recentLogins)],
        ['Cancelled sessions', number(cooking.cancelled)],
      ]} />
    </div>
    <div><h2 className="flex items-center gap-2 text-xl font-bold"><Activity className="text-accent-primary" />Service activity</h2>
      <p className={muted}>This server since {stamp(since)}. Counters reset on restart.</p></div>
    <div className="grid gap-4 lg:grid-cols-2">
      <Stats title="API traffic" rows={[
        ['Requests', number(api.requests)], ['Client errors (4xx)', number(api.rejected)],
        ['Server errors (5xx)', number(api.errors)],
        ['Server error rate', api.failurePercent == null ? 'No requests' : api.failurePercent.toFixed(2) + '%'],
      ]} />
      <Stats title="Gemini usage" rows={[
        ['Requests', number(ai.requests)], ['Chef / scans / planner', [ai.chef, ai.scan, ai.planner].map(number).join(' / ')],
        ['Failed attempts', number(ai.failed)], ['Reported tokens', ai.metered ? number(ai.tokens) : 'Unavailable'],
        ['Estimated cost', cost], ['Requests with pricing', number(ai.priced) + ' / ' + number(ai.requests)],
      ]} />
    </div>
  </>;
}
