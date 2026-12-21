import { useEffect, useState } from 'react';
import { getWasteHistory } from '../../services/pantryService';
import { Button } from '../../components/ui/Button';
import { labelFor, wasteReasons } from './options';

const formatDate = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata',
});

export function WasteHistory() {
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new window.AbortController();
    setError('');
    setData(null);
    getWasteHistory(page, controller.signal).then(result => {
      if (!controller.signal.aborted) setData(result);
    }).catch(err => {
      if (!controller.signal.aborted) setError(err.message || 'Could not load waste history.');
    });
    return () => controller.abort();
  }, [page, retry]);

  if (error) return <div role="alert">{error} <Button onClick={() => setRetry(n => n + 1)}>Retry</Button></div>;
  if (!data) return <p role="status">Loading waste history…</p>;
  if (!data.entries.length) return <p className="text-text-secondary">No waste recorded. Use Log waste on a batch to track discarded food.</p>;

  return (
    <section aria-label="Waste history" className="space-y-5">
      <h3 className="font-display text-xl font-bold">Total discarded by unit</h3>
      <div className="flex flex-wrap gap-3">
        {data.totals.map(total => (
          <span key={total._id} className="rounded-xl border border-border-primary bg-surface-primary px-4 py-3 font-semibold">
            {Number(total.quantity.toPrecision(15))} {total._id}
          </span>
        ))}
      </div>
      <ol className="divide-y divide-border-primary rounded-2xl border border-border-primary bg-surface-primary px-5">
        {data.entries.map(entry => (
          <li key={entry._id} className="flex flex-wrap items-center justify-between gap-3 py-4 text-sm">
            <div className="min-w-0">
              <p className="break-words font-semibold">{entry.name} · {entry.quantity} {entry.unit}</p>
              <time dateTime={entry.recordedAt} className="text-xs text-text-secondary">{formatDate.format(new Date(entry.recordedAt))} IST</time>
            </div>
            <span className="text-amber-300">{labelFor(wasteReasons, entry.reason)}</span>
          </li>
        ))}
      </ol>
      {data.pagination.totalPages > 1 && (
        <nav aria-label="Waste history pages" className="flex flex-wrap items-center justify-center gap-3 text-sm">
          <Button variant="secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</Button>
          {page} / {data.pagination.totalPages}
          <Button variant="secondary" disabled={page >= data.pagination.totalPages} onClick={() => setPage(page + 1)}>Next</Button>
        </nav>
      )}
    </section>
  );
}
