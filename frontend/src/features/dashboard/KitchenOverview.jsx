import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Camera, Package, Plus, RefreshCw } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { LoadingSkeleton } from '../../components/common/LoadingSkeleton';
import { PantryDialog } from '../pantry/PantryDialog';
import { getDashboard, saveItem } from '../../services/pantryService';
import { KitchenReport } from './KitchenReport';

const linkStyle = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-border-primary bg-surface-primary px-5 py-3 text-sm font-semibold hover:border-accent-primary/60';
const clock = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', timeStyle: 'short' });

export function KitchenOverview({ firstName }) {
  const [data, setData] = useState(null);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(true);
  const [revision, setRevision] = useState(0);
  const [message, setMessage] = useState('');
  const refresh = () => setRevision(n => n + 1);

  useEffect(() => {
    let active;
    async function update() {
      if (active && !active.signal.aborted) return;
      const request = new window.AbortController();
      active = request;
      setRefreshing(true);
      try {
        const result = await getDashboard(request.signal);
        if (!request.signal.aborted) {
          setData(result);
          setError('');
        }
      } catch (err) {
        if (!request.signal.aborted) setError(err.message || 'Could not load your kitchen.');
      } finally {
        if (!request.signal.aborted) {
          setRefreshing(false);
          active = null;
        }
      }
    }
    function updateIfVisible() {
      if (!document.hidden) update();
    }
    update();
    const timer = window.setInterval(updateIfVisible, 60000);
    window.addEventListener('focus', updateIfVisible);
    document.addEventListener('visibilitychange', updateIfVisible);
    return () => {
      active?.abort();
      window.clearInterval(timer);
      window.removeEventListener('focus', updateIfVisible);
      document.removeEventListener('visibilitychange', updateIfVisible);
    };
  }, [revision]);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(''), 4000);
    return () => clearTimeout(timer);
  }, [message]);

  async function add(fields) {
    await saveItem(null, fields);
    setAdding(false);
    setMessage(fields.name + ' added to your pantry.');
    refresh();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="break-words font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
            Welcome back, {firstName}<span className="text-accent-primary">.</span>
          </h2>
          <button onClick={refresh} disabled={refreshing} aria-label="Refresh dashboard" aria-describedby="dashboard-time"
            className="mt-1 flex min-h-9 items-center gap-2 text-xs text-text-secondary hover:text-accent-primary">
            <RefreshCw aria-hidden size={14} className={refreshing ? 'motion-safe:animate-spin' : ''} />
            Refresh
          </button>
          <span id="dashboard-time" className="text-xs text-text-secondary" role="status">{refreshing ? 'Updating…' : data ? 'Updated ' + clock.format(new Date(data.updatedAt)) + ' IST' : ''}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button icon={Plus} onClick={() => setAdding(true)}>Add ingredient</Button>
          <Link className={linkStyle} to="/app/scan"><Camera size={16} />Scan Ingredients</Link>
          <Link className={linkStyle} to="/app/pantry"><Package size={16} />My Pantry</Link>
        </div>
      </div>
      {message && <p role="status" className="break-words text-sm text-success">{message}</p>}
      {error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/40 p-4 text-sm text-amber-300">
          <p>{data && 'Showing the last saved overview. '}{error}</p>
          <Button variant="secondary" onClick={refresh} disabled={refreshing}>Retry</Button>
        </div>
      )}
      {data ? <KitchenReport data={data} /> : !error && (
        <div role="status" className="space-y-5">
          <span className="sr-only">Loading your kitchen</span>
          <LoadingSkeleton className="h-28 rounded-2xl" />
          <LoadingSkeleton className="h-64 rounded-2xl" />
        </div>
      )}
      {adding && <PantryDialog mode="add" onClose={() => setAdding(false)} onSubmit={add} />}
    </div>
  );
}
