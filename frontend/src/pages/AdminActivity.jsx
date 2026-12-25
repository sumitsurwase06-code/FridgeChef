import { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { actionLabels } from '../constants/adminActions';
import { apiClient } from '../services/apiClient';

const labels = { feedback: 'Tester feedback updated', 'review-hide': 'Review hidden', 'review-restore': 'Review restored', 'review-dismiss': 'Reports dismissed', 'review-delete': 'Review deleted', 'nutrition-create': 'Nutrition added', 'nutrition-update': 'Nutrition updated', 'ingredient-create': 'Ingredient created', 'ingredient-update': 'Ingredient updated', 'recipe-create': 'Recipe created', 'recipe-update': 'Recipe updated', 'recipe-delete': 'Recipe removed', ...actionLabels, users: 'User directory', details: 'Account details', request: 'Deletion requested', withdraw: 'Deletion withdrawn', overview: 'Dashboard access', setup: 'Administrator setup', access: 'Admin access', activity: 'Activity review' };

const button = 'ui-button ui-primary';

export function AdminActivity({ setAccess }) {
  const [events, setEvents] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!events) return;
    const timer = window.setTimeout(() => setEvents(null), 120000);
    return () => window.clearTimeout(timer);
  }, [events]);

  async function unlock(event) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const password = form.elements.password.value;
    form.reset();
    setError('');
    setBusy(true);
    try {
      const { data } = await apiClient.post('/admin/activity', { password });
      setEvents(data.data.events);
    } catch (err) {
      if (err.status === 403 && err.code !== 'CONFIRMATION_FAILED') setAccess('denied');
      else setError(err.status === 429 ? 'Too many attempts. Try again in 15 minutes.'
        : err.status === 403 ? 'Password confirmation failed.' : 'Could not load activity. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return <section className="space-y-6 ui-card p-5 sm:p-8">
    <div className="flex items-center gap-3">
      <ShieldCheck className="text-accent-primary" size={32} />
      <div><h2 className="text-xl font-bold">Administrator activity</h2>
        <p className="text-sm text-text-secondary">Review the 25 most recent administrator actions.</p>
      </div>
    </div>
    {events ? <>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span>Activity hides after two minutes.</span>
        <button className="font-semibold text-accent-primary" onClick={() => setEvents(null)}>Hide activity</button>
      </div>
      <ul className="divide-y divide-border-primary">{events.map(row => <li key={row._id} className="space-y-1 py-3">
        <div className="flex flex-wrap justify-between gap-2 font-semibold">
          <span>{labels[row.action]}</span><span className={row.outcome === 'allowed' ? 'text-emerald-300' : 'text-amber-300'}>{row.outcome}</span>
        </div>
        <p className="break-all text-xs text-text-secondary">Account {row.actor}{row.target && ' / Target ' + row.target}</p>
        <time className="text-sm text-text-secondary" dateTime={row.at}>{new Date(row.at).toLocaleString()}</time>
      </li>)}</ul>
    </> : <form onSubmit={unlock} className="space-y-4">
      <label className="block text-sm">Confirm your password
        <input required name="password" type="password" autoComplete="current-password" maxLength={256}
          className="mt-2 block w-full rounded-xl border border-border-primary bg-bg-primary p-3" />
      </label>
      {error && <p role="alert">{error}</p>}
      <button className={button} disabled={busy}>{busy ? 'Checking...' : 'View activity'}</button>
    </form>}
  </section>;
}
