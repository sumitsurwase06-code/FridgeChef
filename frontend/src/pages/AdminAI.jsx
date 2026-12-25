import { useEffect, useState } from 'react';
import { apiClient } from '../services/apiClient';

const panel = 'min-w-0 space-y-4 ui-card p-5';
const button = 'ui-button ui-secondary';
const names = { chef: 'AI Chef', scan: 'Ingredient scans', planner: 'Meal planner' };
const reasons = { timeout: 'Timeout', quota: 'Quota or rate limit', invalid: 'Invalid response', access: 'Provider access', provider: 'Other failures' };
const count = value => value == null ? 'Unavailable' : value.toLocaleString();
const time = value => value == null ? 'No timing' : count(value) + ' ms';
const cost = value => value == null ? 'Unpriced' : value > 0 && value < 0.000001 ? '< $0.000001' : '$' + value.toFixed(6);
const stamp = value => new Date(value).toLocaleString();

function Activity({ hourly }) {
  const peak = Math.max(1, ...hourly.map(row => row.requests));
  return <section className={panel}>
    <h3 className="font-bold">Hourly activity across all features</h3>
    <p className="text-sm text-text-secondary">Up to 24 hourly intervals, including the current partial hour. Times are local.</p>
    <div className="max-h-64 space-y-3 overflow-auto">
      {[...hourly].reverse().map(row => <div key={row.start}>
        <div className="flex flex-wrap justify-between gap-1 text-xs">
          <time dateTime={row.start}>{stamp(row.start)}</time>
          <span>{count(row.requests)} calls / {count(row.failed)} failed</span>
        </div>
        <div className="mt-1 flex h-2 overflow-hidden rounded-full bg-bg-primary" aria-hidden="true">
          <div className="bg-accent-primary" style={{ width: (row.requests - row.failed) * 100 / peak + '%' }} />
          <div className="bg-red-400" style={{ width: row.failed * 100 / peak + '%' }} />
        </div>
      </div>)}
    </div>
  </section>;
}

function Report({ data }) {
  const [feature, setFeature] = useState('all');
  const stats = data.features.find(row => row.feature === feature) ?? data.total;
  const coverage = value => count(value) + ' of ' + count(stats.requests) + ' calls';
  const cards = [
    ['Provider calls', count(stats.requests), count(stats.failed) + ' failed'],
    ['Average duration', time(stats.averageMs), 'Slowest ' + time(stats.slowestMs)],
    ['Reported tokens', stats.metered ? count(stats.tokens) : 'Unavailable', coverage(stats.metered)],
    ['Estimated USD', cost(stats.estimatedUsd), coverage(stats.priced)],
  ];
  return <>
    <p className="text-sm text-text-secondary">Gemini key {data.configured ? 'configured' : 'missing'} / Updated {stamp(data.at)}.
      {' '}This server only, since {stamp(data.since)}. Restarting resets the counters. Scan retries count separately.</p>
    <div className="flex flex-wrap gap-2" aria-label="Feature filter">
      {Object.entries({ all: 'All features', ...names }).map(([key, label]) =>
        <button key={key} aria-pressed={feature === key} className={button + (feature === key ? ' bg-accent-primary text-black' : '')}
          onClick={() => setFeature(key)}>{label}</button>)}
    </div>
    {!stats.requests && <p role="status">No calls recorded for this selection yet.</p>}
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map(([label, value, note]) => <div className={panel} key={label}>
        <h3 className="text-sm">{label}</h3><strong className="block break-words text-xl">{value}</strong>
        <p className="text-sm text-text-secondary">{note}</p>
      </div>)}
    </div>
    <div className="grid gap-4 lg:grid-cols-2">
      <section className={panel}>
        <h3 className="font-bold">Token breakdown</h3>
        {['input', 'output', 'thinking'].map(key => <div className="flex justify-between" key={key}>
          <span className="capitalize">{key}</span><strong>{count(stats[key])}</strong></div>)}
        <p className="text-sm text-text-secondary">Only reported counts are included. Estimates use configured rates per million tokens.
          {' '}Input {data.rates.input == null ? 'unset' : '$' + data.rates.input}, output including thinking {data.rates.output == null ? 'unset' : '$' + data.rates.output}.</p>
      </section>
      <section className={panel}>
        <h3 className="font-bold">Failure breakdown</h3>
        {Object.entries(reasons).map(([key, label]) => <div className="flex justify-between" key={key}>
          <span>{label}</span><strong>{count(stats.failures[key])}</strong></div>)}
        {!!stats.requests && <p className="text-sm">{(100 * stats.failed / stats.requests).toFixed(1)}% of calls failed</p>}
      </section>
    </div>
    <Activity hourly={data.hourly} />
  </>;
}

export function AdminAI({ setAccess }) {
  const [data, setData] = useState(null);
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState(false);
  useEffect(() => {
    const controller = new window.AbortController();
    const { signal } = controller;
    apiClient.get('/admin/ai', { signal }).then(response => {
      if (!signal.aborted) setData(response.data.data);
    }).catch(err => {
      if (signal.aborted) return;
      if (err.status === 403) setAccess('denied');
      else setError(true);
    }).finally(() => { if (!signal.aborted) setBusy(false); });
    return () => controller.abort();
  }, [version, setAccess]);
  return <section className="min-w-0 space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-xl font-bold">AI usage and performance</h2>
      <button className={button} disabled={busy} onClick={() => {
        setBusy(true); setError(false); setVersion(value => value + 1);
      }}>{busy ? 'Loading...' : 'Refresh metrics'}</button>
    </div>
    {error && <p role="alert">Refresh failed. Any visible figures are from the last successful update.</p>}
    {data && <Report data={data} />}
  </section>;
}
