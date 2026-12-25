import { useEffect, useState } from 'react';
import { Star } from 'lucide-react';
import { changeReview, getReviews, reportReview, reportReasons } from '../../services/recipeService';

function Report({ id, row }) {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  async function submit(event) {
    event.preventDefault();
    setSending(true);
    try {
      await reportReview(id, row, event.currentTarget.elements.reason.value);
      setSent(true);
    } catch (err) {
      setError(err.message || 'Could not send report.');
    } finally { setSending(false); }
  }
  if (sent || row.reported) return <p className="mt-2 text-sm" role="status">Reported for review</p>;
  if (!open) return <button className="mt-2 text-sm text-text-secondary underline" onClick={() => setOpen(true)}>Report review</button>;
  return <form onSubmit={submit} className="mt-3 space-y-2 text-sm">
    <label>Reason for reporting<select required name="reason" className="block w-full rounded-xl bg-bg-primary p-3">
      <option value="">Choose a reason</option>
      {Object.entries(reportReasons).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
    </select></label>
    {error && <p role="alert">{error}</p>}
    <button disabled={sending} className="mr-4 font-bold text-accent-primary">Send report</button>
    <button disabled={sending} type="button" onClick={() => setOpen(false)}>Cancel</button>
  </form>;
}

export function Reviews({ id, onChange }) {
  const [data, setData] = useState(null);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(true);
  const [message, setMessage] = useState('');
  const [attempt, setAttempt] = useState(0);

  function load(result) {
    setData(result);
    setRating(result.mine?.rating ?? 0);
    setComment(result.mine?.comment ?? '');
  }

  useEffect(() => {
    const controller = new window.AbortController();
    getReviews(id, 1, controller.signal).then(result => {
      if (!controller.signal.aborted) load(result);
    }).catch(() => {
      if (!controller.signal.aborted) setMessage('Could not load reviews.');
    }).finally(() => {
      if (!controller.signal.aborted) setBusy(false);
    });
    return () => controller.abort();
  }, [id, attempt]);

  async function submit(remove) {
    if (remove && !window.confirm('Delete your rating and review?')) return;
    setBusy(true);
    setMessage('');
    try {
      const result = await changeReview(id, remove ? null : { rating, comment: comment.trim() });
      load(result);
      onChange();
      setMessage(remove ? 'Review deleted.' : 'Rating saved.');
    } catch {
      setMessage('Could not update your rating. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function turnPage(page) {
    setBusy(true);
    setMessage('');
    try {
      setData(await getReviews(id, page));
    } catch {
      setMessage('Could not load more reviews.');
    } finally {
      setBusy(false);
    }
  }

  if (!data) return <div role="status" className="py-6">{busy ? 'Loading reviews…' : <>
    {message} <button onClick={() => { setBusy(true); setAttempt(attempt + 1); }}>Retry</button>
  </>}</div>;

  return <section className="space-y-4 py-4">
    <h3 className="text-lg font-bold">{data.rating.count
      ? '★ ' + data.rating.average + ' / 5 · ' + data.rating.count + (data.rating.count === 1 ? ' rating' : ' ratings')
      : 'Be the first to rate this recipe'}</h3>
    {data.mine?.hidden && <p role="status">A moderator has hidden your review and rating. Edits stay hidden until restored.</p>}
    <form className="space-y-2 rounded-2xl bg-surface-elevated p-4"
      onSubmit={event => { event.preventDefault(); submit(false); }}>
      <fieldset disabled={busy}>
        <legend className="text-sm font-semibold">Your rating</legend>
        {[1, 2, 3, 4, 5].map(n => <button key={n} type="button" className="w-10"
          aria-pressed={rating === n} aria-label={n + (n === 1 ? ' star' : ' stars')} onClick={() => setRating(n)}>
          <Star size={24} className={rating >= n ? 'fill-current text-accent-primary' : 'text-text-secondary'} />
        </button>)}
      </fieldset>
      <textarea className="w-full resize-y rounded-xl bg-bg-primary p-3 text-sm" rows={3}
        aria-label="Your review" placeholder="What worked well? What would you change? (optional)"
        maxLength={1000} disabled={busy} value={comment} onChange={event => setComment(event.target.value)} />
      <p className="text-xs text-text-secondary">{data.mine?.hidden ? 'Hidden from other cooks.' : 'Shared with signed-in cooks without your name.'} {comment.length}/1000</p>
      <div className="flex flex-wrap gap-3">
        <button className="rounded-xl bg-accent-primary px-4 text-sm text-black" disabled={busy || !rating}>
          {data.mine ? 'Update rating' : 'Post rating'}
        </button>
        {data.mine && <button type="button" className="text-sm text-red-300" disabled={busy}
          onClick={() => submit(true)}>Delete review</button>}
      </div>
      <p role="status" className="text-sm">{message}</p>
    </form>
    {data.reviews.map(row => <div key={row.id} className="border-t border-border-primary pt-3">
      <div className="flex items-center justify-between text-sm">
        <span className="text-accent-primary">★ {row.rating}/5 · {row.own ? 'You' : 'Community cook'}</span>
        <time className="text-text-secondary" dateTime={row.updatedAt}>{new Date(row.updatedAt).toLocaleDateString()}</time>
      </div>
      {row.comment && <p className="mt-2 whitespace-pre-wrap break-words">{row.comment}</p>}
      {!row.own && <Report id={id} row={row} />}
    </div>)}
    {data.totalPages > 1 && <div className="flex items-center justify-between text-sm">
      <button disabled={busy || data.page <= 1} onClick={() => turnPage(data.page - 1)}>Previous</button>
      {data.page} / {data.totalPages}
      <button disabled={busy || data.page >= data.totalPages} onClick={() => turnPage(data.page + 1)}>Next</button>
    </div>}
  </section>;
}
