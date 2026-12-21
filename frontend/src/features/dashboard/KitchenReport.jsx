import { lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowUpRight, CalendarClock, Camera, CircleOff, Package, TimerOff, Upload } from 'lucide-react';
import { categories, locations, labelFor, countdown } from '../pantry/options';
import { LoadingSkeleton } from '../../components/common/LoadingSkeleton';

const WasteChart = lazy(() => import('./WasteChart'));
const panel = 'min-w-0 rounded-3xl border border-border-primary bg-bg-secondary p-5 sm:p-6';
const heading = 'font-display text-lg font-bold';
const secondary = 'text-sm text-text-secondary';
const date = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });
const metrics = [
  ['totalItems', 'Total batches', Package, 'text-accent-primary', ''],
  ['expiringSoon', 'Expiring soon', CalendarClock, 'text-amber-300', '?expiry=expiring_soon&sort=expiry'],
  ['expired', 'Expired', TimerOff, 'text-red-300', '?expiry=expired'],
  ['lowStock', 'Low stock', AlertCircle, 'text-amber-300', '?stock=low_stock'],
  ['outOfStock', 'Out of stock', CircleOff, 'text-red-300', '?stock=out_of_stock'],
];

function More({ path, children }) {
  return (
    <Link to={path} className="inline-flex min-h-9 shrink-0 items-center gap-1 text-xs font-semibold text-accent-primary hover:underline">
      {children}<ArrowUpRight aria-hidden size={14} />
    </Link>
  );
}

function Batches({ items, alerts = false }) {
  return (
    <section className={panel}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className={heading}>{alerts ? 'Expiry alerts' : 'Recently added'}</h3>
        <More path={alerts ? '/app/pantry?sort=expiry' : '/app/pantry'}>{alerts ? 'Check dates' : 'All batches'}</More>
      </div>
      {items.length === 0 ? (
        <p className={'mt-5 ' + secondary}>{alerts ? 'No stocked batches are expired or due within three days.' : 'Add an ingredient to start tracking your pantry.'}</p>
      ) : (
        <ul className="mt-2 divide-y divide-border-primary">
          {items.map(item => (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <div className="min-w-0">
                <p className="break-words text-sm font-semibold">{item.name}</p>
                <p className="text-xs text-text-secondary">{item.quantity} {item.unit} · {labelFor(locations, item.storageLocation)}</p>
              </div>
              {alerts ? (
                <span className={'text-xs font-semibold ' + (item.daysToExpiry < 0 ? 'text-red-300' : 'text-amber-300')}>
                  {countdown(item.daysToExpiry)}
                </span>
              ) : <time className="text-xs text-text-secondary" dateTime={item.createdAt}>{date.format(new Date(item.createdAt))}</time>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Breakdown({ title, groups, options, param, total }) {
  return (
    <section className={panel}>
      <h3 className={heading}>{title}</h3>
      {!total && <p className={'mt-4 ' + secondary}>No batches yet.</p>}
      <div className="mt-2 max-h-72 overflow-y-auto">
        {groups.map(group => (
          <Link key={group.value} to={'/app/pantry?' + param + '=' + group.value}
            className="block rounded-lg px-1 py-2 hover:bg-surface-primary">
            <span className="flex items-center justify-between gap-2 text-sm">
              {labelFor(options, group.value)}<span className="tabular-nums">{group.count}</span>
            </span>
            <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-surface-elevated">
              <span className={'block h-full rounded-full ' + (param === 'category' ? 'bg-accent-primary' : 'bg-emerald-400')}
                style={{ width: (100 * group.count / total) + '%' }} />
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

function Waste({ waste }) {
  const count = waste.days.reduce((n, day) => n + day.count, 0);
  return (
    <section className={panel}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className={heading}>Food waste</h3>
        <More path="/app/pantry?view=waste">Waste history</More>
      </div>
      <p className={secondary}>{count} {count === 1 ? 'entry' : 'entries'} in the last 7 days</p>
      {count > 0 ? (
        <>
          <Suspense fallback={<LoadingSkeleton className="mt-4 h-40 rounded-2xl" />}>
            <WasteChart days={waste.days} />
          </Suspense>
          <ul className="sr-only">{waste.days.map(day => <li key={day.date}>{day.date} — {day.count}</li>)}</ul>
          <div className="mt-3 flex flex-wrap gap-2">
            {waste.totals.map(row => (
              <span key={row.unit} className="rounded-lg bg-surface-elevated px-3 py-1.5 text-sm font-medium">
                {Number(row.quantity.toPrecision(15))} {row.unit}
              </span>
            ))}
          </div>
        </>
      ) : <p className={'mt-5 ' + secondary}>Use Log waste on a pantry batch to see daily entries and totals by unit.</p>}
    </section>
  );
}

function Scans({ scans }) {
  return (
    <section className={panel}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className={heading}>Recent AI scans</h3>
        <More path="/app/scans">Scan history</More>
      </div>
      {!scans.length && <p className={'mt-5 ' + secondary}>Camera scans and uploaded photos will appear here.</p>}
      <ul className="mt-2 divide-y divide-border-primary">
        {scans.map(scan => {
          const Icon = scan.source === 'camera' ? Camera : Upload;
          const failed = scan.status === 'failed';
          return (
            <li key={scan.id}>
              <Link to={failed ? '/app/scan' : '/app/scans/' + scan.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg py-3 text-sm hover:text-accent-primary">
                <span className="flex items-center gap-3">
                  <Icon aria-hidden size={18} className="text-accent-primary" />
                  <span>
                    <span className="block font-semibold">{scan.source === 'camera' ? 'Camera' : 'Upload'} · {date.format(new Date(scan.createdAt))}</span>
                    <span className="text-xs text-text-secondary">
                      {failed ? 'Recognition failed' : scan.status === 'confirmed' ?
                        scan.imported + ' of ' + scan.count + ' added to pantry' :
                        scan.count + ' detected'}
                    </span>
                  </span>
                </span>
                <span className="text-xs font-semibold text-accent-primary">
                  {failed ? 'Try again' : scan.status === 'review' ? 'Review' : 'View scan'}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function KitchenReport({ data }) {
  return (
    <>
      <nav aria-label="Pantry overview" className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {metrics.map(([key, label, Icon, color, query], index) => (
          <Link key={key} to={'/app/pantry' + query}
            className={'group rounded-2xl border border-border-primary bg-surface-primary p-4 hover:border-accent-primary/60 ' + (index ? '' : 'col-span-2 sm:col-span-1')}>
            <span className="flex items-center justify-between">
              <Icon size={19} aria-hidden className={color} />
              <ArrowUpRight size={15} aria-hidden className="text-text-secondary group-hover:text-accent-primary" />
            </span>
            <span className="mt-3 block font-display text-3xl font-bold tabular-nums">{data.summary[key]}</span>
            <span className="text-xs text-text-secondary">{label}</span>
          </Link>
        ))}
      </nav>
      <div className="grid gap-5 md:grid-cols-2">
        <Batches items={data.alerts} alerts />
        <Batches items={data.recent} />
        <Scans scans={data.scans} />
        <Waste waste={data.waste} />
        <Breakdown title="Batches by category" groups={data.categories} options={categories} param="category" total={data.summary.totalItems} />
        <Breakdown title="Batches by location" groups={data.locations} options={locations} param="storageLocation" total={data.summary.totalItems} />
      </div>
    </>
  );
}
