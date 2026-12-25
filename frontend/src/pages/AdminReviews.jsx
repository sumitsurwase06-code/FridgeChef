import { useEffect, useState } from 'react';
import { apiClient } from '../services/apiClient';
import { reportReasons } from '../services/recipeService';

const url = '/admin/reviews';
const button = 'ui-button ui-secondary';
const field = 'ui-field mt-1';
const panel = 'min-w-0 space-y-4 ui-card p-5';
const messages = { hide: 'Review hidden.', restore: 'Review restored.', dismiss: 'Reports dismissed.', delete: 'Review permanently deleted.' };

export function AdminReviews({ setAccess }) {
  const [query, setQuery] = useState({ filter: 'reported', page: 1 });
  const [search, setSearch] = useState('');
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(true);
  const [message, setMessage] = useState('');

  useEffect(() => {
    const controller = new window.AbortController();
    const { signal } = controller;
    apiClient.get(url, { params: query, signal }).then(response => {
      if (!signal.aborted) setData(response.data.data);
    }).catch(error => {
      if (signal.aborted) return;
      if (error.status === 403) setAccess('denied');
      else setMessage('Could not load reviews. Try refreshing.');
    }).finally(() => { if (!signal.aborted) setBusy(false); });
    return () => controller.abort();
  }, [query, setAccess]);

  function load(change, notice = '') {
    setBusy(true);
    setMessage(notice);
    setData(null);
    setQuery({ ...query, page: 1, ...change });
  }

  async function decide(row, action) {
    if (action === 'delete' && !window.confirm('Permanently delete this review and rating? This cannot be undone.')) return;
    setBusy(true);
    try {
      await apiClient.post(url + '/' + row.id, { action, revision: row.revision });
      load({ page: data.reviews.length === 1 ? Math.max(1, query.page - 1) : query.page }, messages[action]);
    } catch (err) {
      if (err.status === 403) setAccess('denied');
      setMessage(err.message || 'Action failed. Refresh to check this review.');
      setBusy(false);
    }
  }

  return <section className="min-w-0 space-y-4">
    <div className={panel}>
      <h2 className="text-xl font-bold">Review moderation</h2>
      <p className="text-sm text-text-secondary">Hiding removes the review from community ratings. Restoring makes it visible and clears its reports.</p>
      <fieldset disabled={busy} className="grid min-w-0 gap-3 sm:grid-cols-2">
        <label>Review status<select className={field} value={query.filter} onChange={e => load({ filter: e.target.value })}>
          <option value="reported">Reported</option><option value="visible">Visible</option>
          <option value="hidden">Hidden</option><option value="all">All reviews</option>
        </select></label>
        <label>Star rating<select className={field} value={query.rating || ''} onChange={e => load({ rating: e.target.value || undefined })}>
          <option value="">Any rating</option>{[5,4,3,2,1].map(n => <option key={n} value={n}>{n} / 5</option>)}
        </select></label>
      </fieldset>
      <form className="flex flex-wrap items-end gap-2" onSubmit={e => { e.preventDefault(); load({ search: search.trim() }); }}>
        <label className="min-w-0 flex-1 basis-48">Recipe or comment<input className={field} type="search" maxLength={100}
          value={search} onChange={e => setSearch(e.target.value)} /></label>
        <button className={button} disabled={busy}>Search reviews</button>
        <button type="button" className={button} disabled={busy} onClick={() => load({ page: query.page })}>Refresh</button>
      </form>
      <p role="status">{busy ? 'Loading...' : message}</p>
    </div>
    {data && <>
      <p>{data.total ? data.total + ' matching reviews' : 'No matching reviews.'}</p>
      {data.reviews.map(row => <article key={row.id} className={panel}>
        <div className="flex flex-wrap justify-between gap-2">
          <h3 className="min-w-0 break-words font-bold">{row.title}</h3>
          <strong className="text-accent-primary">{row.rating} / 5</strong>
        </div>
        <p className="text-sm text-text-secondary">{row.hidden ? 'Hidden' : 'Visible'} / {new Date(row.updatedAt).toLocaleString()}</p>
        <p className="whitespace-pre-wrap break-words">{row.comment || 'Rating only'}</p>
        {!!row.reports.length && <div className="flex flex-wrap gap-2">{[...new Set(row.reports)].map(reason =>
          <span className="rounded-lg bg-bg-primary px-3 py-2 text-sm" key={reason}>{reportReasons[reason]} ({row.reports.filter(r => r === reason).length})</span>)}</div>}
        <fieldset className="flex min-w-0 flex-wrap gap-2" disabled={busy}>
          {row.hidden ? <button className={button} onClick={() => decide(row, 'restore')}>Restore review</button>
            : <button className={button} onClick={() => decide(row, 'hide')}>Hide review</button>}
          {!row.hidden && !!row.reports.length && <button className={button} onClick={() => decide(row, 'dismiss')}>Dismiss reports</button>}
          <button className={button + ' text-red-300'} onClick={() => decide(row, 'delete')}>Delete permanently</button>
        </fieldset>
      </article>)}
      {data.pages > 1 && <div className="flex items-center justify-between">
        <button className={button} disabled={busy || query.page === 1} onClick={() => load({ page: query.page - 1 })}>Previous</button>
        {query.page} / {data.pages}
        <button className={button} disabled={busy || query.page >= data.pages} onClick={() => load({ page: query.page + 1 })}>Next</button>
      </div>}
    </>}
  </section>;
}
