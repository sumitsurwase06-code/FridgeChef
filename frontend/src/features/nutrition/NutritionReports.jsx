import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, FileText, Download } from 'lucide-react';
import { getReport } from '../../services/intake';
import { metrics } from './diary';

function csv(report) {
  const rows = [
    ['Period', 'Start', 'End', 'Logged days'],
    [report.period, report.start, report.end, report.loggedDays],
    [],
    ['Nutrient', 'Unit', 'Known days', 'Total', 'Daily average', 'Current daily target', 'Comparison', 'Days meeting target'],
    ...metrics.map(([key, label, unit]) => {
      const row = report.summary[key];
      return [label, unit, row.known, row.total, row.average, row.target,
        key === 'sodiumMg' ? 'At or below' : 'At or above', row.met];
    }),
    [],
    ['Date', 'Logged', ...metrics.map(([, label, unit]) => label + ' (' + unit + ')')],
    ...report.series.map(({ date, totals }) => [date, totals ? 'Yes' : 'No', ...metrics.map(([key]) => totals?.[key])]),
  ];
  return 'data:text/csv;charset=utf-8,' + encodeURIComponent(rows.map(row => row.join(',')).join('\r\n'));
}

function Report({ date, period }) {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new window.AbortController();
    getReport(date, period, controller.signal).then(result => {
      if (!controller.signal.aborted) setData(result);
    }).catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    });
    return () => controller.abort();
  }, [date, period, attempt]);
  if (failed) return <p role="alert">Could not load report. <button className="text-accent-primary"
    onClick={() => { setFailed(false); setAttempt(value => value + 1); }}>Retry report</button></p>;
  if (!data) return <p role="status">Preparing report…</p>;
  return <div className="space-y-4 text-sm">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h4 className="font-bold">{data.start} – {data.end}</h4>
        <p className="text-text-secondary">{data.loggedDays} of {data.series.length} days logged</p>
      </div>
      <a className="flex items-center gap-2 font-semibold text-accent-primary" href={csv(data)}
        download={'FridgeChef-' + period + '-' + data.start + '.csv'}><Download size={16} />Download CSV</a>
    </div>
    {!data.loggedDays ? <p>No meals logged for this period. <Link className="underline" to={'/app/nutrition/diary?date=' + date}>Open diary</Link></p> : <>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {metrics.map(([key, label, unit]) => {
          const { average, total, known, target, met } = data.summary[key];
          return <section key={key} className="rounded-xl bg-bg-primary p-3 tabular-nums">
            <h5 className="font-semibold">{label}</h5>
            {known ? <>
              <p className="mt-1"><strong className="text-xl">{average} {unit}</strong> daily avg.</p>
              <p className="text-text-secondary">{total} {unit} across {known} {known === 1 ? 'day' : 'days'}</p>
              <p className="mt-2 text-accent-primary">{target == null ? 'No goal set'
                : met + '/' + known + ' days ' + (key === 'sodiumMg' ? 'at or below ' : 'at or above ') + target + ' ' + unit}</p>
            </> : <p className="text-text-secondary">No known values</p>}
          </section>;
        })}
      </div>
      <p className="text-xs text-text-secondary">Totals and averages use only days with known values for each nutrient. Partial days count. Comparisons use current goals, including the sodium limit.</p>
      <details>
        <summary className="cursor-pointer font-semibold">Daily breakdown</summary>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full whitespace-nowrap text-right text-xs tabular-nums">
            <thead><tr><th className="text-left">Diary date</th>{metrics.map(([key, label, unit]) =>
              <th className="p-2" key={key}>{label} ({unit})</th>)}</tr></thead>
            <tbody>{data.series.map(({ date: day, totals }) => <tr key={day} className="border-t border-border-primary">
              <th className="py-3 text-left"><Link className="text-accent-primary" to={'/app/nutrition/diary?date=' + day}>{day}</Link></th>
              {totals ? metrics.map(([key]) => <td className="px-2" key={key}>{totals[key] ?? 'Unknown'}</td>)
                : <td className="px-2 text-left text-text-secondary" colSpan={metrics.length}>No entries</td>}
            </tr>)}</tbody>
          </table>
        </div>
      </details>
    </>}
  </div>;
}

export function NutritionReports({ date, goals }) {
  const [open, setOpen] = useState(false);
  const [period, setPeriod] = useState('week');
  const [selected, setSelected] = useState(null);
  const anchor = selected?.dashboard === date ? selected.value : date;
  return <section className="min-w-0 space-y-4 ui-card p-4">
    <h3><button className="flex w-full items-center gap-2 font-bold" aria-expanded={open} onClick={() => setOpen(!open)}>
      <FileText size={20} className="text-accent-primary" />Nutrition reports
      <ChevronDown className={'ml-auto ' + (open ? 'rotate-180' : '')} />
    </button></h3>
    {open && <>
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <div className="flex gap-1">{['week', 'month'].map(value =>
          <button key={value} className="rounded-xl px-3 py-2 font-semibold aria-pressed:bg-accent-primary aria-pressed:text-black"
            aria-pressed={period === value} onClick={() => setPeriod(value)}>{value === 'week' ? 'Weekly' : 'Monthly'}</button>)}</div>
        <label>Period containing <input type="date" className="rounded-xl bg-bg-primary p-2" value={anchor}
          onChange={event => setSelected({ dashboard: date, value: event.target.value || date })} /></label>
      </div>
      <Report key={anchor + period + JSON.stringify(goals)} date={anchor} period={period} />
    </>}
  </section>;
}
