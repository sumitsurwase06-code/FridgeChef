import { useEffect, useState } from 'react';
import { apiClient } from '../services/apiClient';

const panel = 'min-w-0 space-y-4 ui-card p-5';
const button = 'ui-button ui-secondary';
const grid = 'grid gap-3 sm:grid-cols-2 xl:grid-cols-4';
const ms = value => value == null ? 'No samples' : value.toFixed(1) + ' ms';
const memory = bytes => (bytes / 1048576).toFixed(1) + ' MiB';
const uptime = seconds => Math.floor(seconds / 86400) + 'd ' + Math.floor(seconds / 3600) % 24 + 'h ' + Math.floor(seconds / 60) % 60 + 'm ' + seconds % 60 + 's';

function Metric({ label, value, note }) {
  return <div className="min-w-0 space-y-2 rounded-2xl bg-bg-primary p-4">
    <div className="text-sm text-text-secondary">{label}</div>
    <strong className="block break-words text-lg">{value}</strong>
    <div className="text-xs text-text-secondary">{note}</div>
  </div>;
}

function Traffic({ rows }) {
  const [range, setRange] = useState(15);
  const minutes = rows.slice(-range);
  const sum = key => minutes.reduce((total, row) => total + row[key], 0);
  const requests = sum('requests');
  const peak = Math.max(1, ...minutes.map(row => row.requests));
  const statuses = {};
  for (const row of minutes) {
    for (const [code, count] of Object.entries(row.statuses)) statuses[code] = (statuses[code] || 0) + count;
  }
  return <section className={panel}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h3 className="font-bold">API performance</h3>
      <div className="flex flex-wrap gap-2">{[5, 15, 60].map(n =>
        <button key={n} className={button + (range === n ? ' bg-accent-primary text-black' : '')}
          aria-pressed={range === n} onClick={() => setRange(n)}>{n} min</button>)}</div>
    </div>
    <p className="text-sm text-text-secondary">This process only. Showing {minutes.length} minute intervals including the current minute. Monitoring requests are included.</p>
    <div className={grid}>
      <Metric label="Completed requests" value={requests.toLocaleString()} note={sum('aborted') + ' disconnected before completion'} />
      <Metric label="Average response" value={requests ? ms(sum('durationMs') / requests) : 'No samples'}
        note={'Slowest ' + (requests ? ms(Math.max(...minutes.map(row => row.maxMs))) : 'unavailable')} />
      <Metric label="Slow responses" value={sum('slow')} note="At least one second" />
      <Metric label="Server error rate" value={requests ? (100 * sum('errors') / requests).toFixed(2) + '%' : 'No samples'}
        note={sum('errors') + ' server errors / ' + sum('rejected') + ' client errors'} />
    </div>
    <h4 className="font-semibold">HTTP errors by status</h4>
    <div className="flex flex-wrap gap-2 text-sm">
      {Object.entries(statuses).map(([code, count]) => <span key={code} className="rounded-lg bg-bg-primary px-3 py-2">HTTP {code} ({count})</span>)}
      {!Object.keys(statuses).length && 'No HTTP errors in this interval.'}
    </div>
    <h4 className="font-semibold">Requests per minute</h4>
    <div className="max-h-60 space-y-3 overflow-auto">
      {[...minutes].reverse().map(row => <div key={row.start}>
        <div className="flex flex-wrap justify-between gap-1 text-xs">
          <time dateTime={row.start}>{new Date(row.start).toLocaleTimeString()}</time>
          <span>{row.requests} completed / {row.rejected} client errors / {row.errors} server errors</span>
        </div>
        <div className="mt-1 flex h-2 overflow-hidden rounded-full bg-bg-primary" aria-hidden="true">
          <div className="bg-emerald-400" style={{ width: (row.requests - row.errors - row.rejected) * 100 / peak + '%' }} />
          <div className="bg-amber-400" style={{ width: row.rejected * 100 / peak + '%' }} />
          <div className="bg-red-400" style={{ width: row.errors * 100 / peak + '%' }} />
        </div>
      </div>)}
    </div>
  </section>;
}

async function diagnose(signal) {
  try {
    await apiClient.get('/health', { signal, timeout: 3000 });
  } catch {
    return 'Backend health check failed. Check the server and network connection.';
  }
  try {
    await apiClient.get('/ready', { signal, timeout: 3500 });
    return 'Backend and database readiness checks passed. Detailed metrics could not load.';
  } catch (err) {
    return err.code === 'DATABASE_UNAVAILABLE'
      ? 'Backend reachable. Database unavailable.'
      : 'Backend reachable. Database readiness could not be confirmed.';
  }
}

export function AdminSystem({ setAccess }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [auto, setAuto] = useState(false);
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState(true);
  useEffect(() => {
    const controller = new window.AbortController();
    const { signal } = controller;
    let timer;
    async function refresh() {
      setBusy(true);
      try {
        const response = await apiClient.get('/admin/system', { signal });
        if (!signal.aborted) {
          setData(response.data.data);
          setError('');
        }
      } catch (err) {
        if (signal.aborted) return;
        if (err.status === 403 || err.status === 401) return setAccess('denied');
        const message = await diagnose(signal);
        if (!signal.aborted) setError(message);
      } finally {
        if (!signal.aborted) {
          setBusy(false);
          if (auto) timer = window.setTimeout(refresh, 30000);
        }
      }
    }
    refresh();
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [version, auto, setAccess]);

  const resources = data?.resources;
  return <section className="min-w-0 space-y-5">
    <div className="flex flex-wrap items-center gap-3">
      <h2 className="mr-auto text-xl font-bold">System health</h2>
      <label className="text-sm"><input type="checkbox" checked={auto} onChange={e => setAuto(e.target.checked)} /> Refresh every 30 seconds</label>
      <button className={button} disabled={busy} onClick={() => setVersion(version + 1)}>{busy ? 'Checking...' : 'Refresh health'}</button>
    </div>
    {error && <p role="alert" className="text-amber-300">{error} {data && 'Showing the last successful snapshot.'}</p>}
    {data && <>
      <section className={panel}>
        <h3 className="font-bold">{error ? 'Last known status' : 'Service status'}</h3>
        <p className="text-sm text-text-secondary">Checked {new Date(data.at).toLocaleString()}</p>
        <div className={grid}>
          <Metric label="Backend" value="Reachable" note={'Uptime ' + uptime(data.uptimeSeconds)} />
          <Metric label="MongoDB" value={data.database.state === 'connected' ? 'Connected' : 'Check failed'}
            note={data.database.latencyMs == null ? data.database.state : 'Ping ' + ms(data.database.latencyMs)} />
          <Metric label="Process CPU" value={resources.cpuPercent == null ? 'Sampling' : resources.cpuPercent + '%'}
            note={resources.sampleSeconds ? 'Average over ' + resources.sampleSeconds + ' s. 100% equals one core.' : 'Refresh for a new sample.'} />
          <Metric label="Resident memory" value={memory(resources.rss)} note={'Heap ' + memory(resources.heapUsed) + ' of ' + memory(resources.heapTotal)} />
        </div>
      </section>
      <Traffic rows={data.traffic} />
    </>}
  </section>;
}
