import { LoadingState, LoadError } from '../components/common/RequestState';
import { useEffect, useState } from 'react';
import { apiClient } from '../services/apiClient';
import { useAuthStore } from '../store/useAuthStore';

import { actionLabels } from '../constants/adminActions';
const field = 'ui-field w-auto';
const button = 'ui-button ui-secondary';
const muted = 'text-sm text-text-secondary';
const date = value => value ? new Date(value).toLocaleString() : 'Never';

function Account({ user, owner, close, setAccess }) {
  const actor = useAuthStore(state => state.user?.id);
  const [action, setAction] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const protectedAccount = user.owner || user.id === actor || (!owner && user.role === 'admin');
  const actions = user.deleting ? ['delete'] : [
    user.status === 'active' ? 'suspend' : 'reactivate', 'revoke',
    ...(owner && user.role === 'admin' ? ['demote'] : []),
    ...(owner && user.role === 'user' && user.status === 'active' && !user.deletionRequestedAt ? ['promote'] : []),
    ...(user.deletionRequestedAt ? ['decline', 'delete'] : []),
  ];
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const body = { action, updatedAt: user.updatedAt, password: form.elements.password.value,
      confirmEmail: form.elements.confirmEmail?.value };
    form.reset();
    setBusy(true);
    setError('');
    try {
      await apiClient.post('/admin/users/' + user.id, body);
      close(actionLabels[action] + ' completed.');
    } catch (err) {
      if (err.status === 403 && err.code !== 'CONFIRMATION_FAILED') setAccess('denied');
      else setError(err.status === 429 ? 'Too many attempts. Try again in 15 minutes.'
        : err.status >= 400 && err.status < 500 ? err.message : 'Update unconfirmed. Reload the account before retrying.');
    } finally { setBusy(false); }
  }
  return <section className="space-y-4">
    <button className={button} disabled={busy} onClick={() => close()}>Back to users</button>
    <h2 className="break-words text-xl font-bold">{user.fullName}</h2>
    <p className="break-all">{user.email}</p>
    <dl className="grid gap-3 sm:grid-cols-2">{[
      ['Account ID', user.id], ['Role', user.owner ? 'Initial administrator' : user.role],
      ['Status', user.status], ['Active sessions', user.sessions], ['Joined', date(user.createdAt)],
      ['Last sign-in', date(user.lastLoginAt)], ['Onboarding', user.onboardingCompleted ? 'Complete' : 'Incomplete'],
      ['Deletion requested', date(user.deletionRequestedAt)],
    ].map(([label, value]) => <div key={label}><dt className={muted}>{label}</dt><dd className="break-all">{value}</dd></div>)}</dl>
    {protectedAccount ? <p className={muted}>This account is protected.</p> : <>
      {user.deleting && <p role="alert">Deletion incomplete. Retry to finish removing the account.</p>}
      <div className="flex flex-wrap gap-2">{actions.map(key => <button key={key} className={button + ' aria-pressed:border-accent-primary'}
        disabled={busy} aria-pressed={action === key} onClick={() => { setAction(key); setError(''); }}>{actionLabels[key]}</button>)}</div>
      {action && <form key={action} onSubmit={submit} className="grid max-w-md gap-3">
        <strong>{actionLabels[action]}?</strong>
        {action === 'delete' ? <>
          <p className="text-red-300">This permanently removes the account and its kitchen data. Audit events remain.</p>
          <input required type="email" className={field} aria-label="Confirm account email" placeholder="Type the account email" name="confirmEmail" />
        </> : action !== 'decline' && <p className={muted}>This signs the user out of all devices.</p>}
        <input required name="password" type="password" autoComplete="current-password" aria-label="Administrator password"
          placeholder="Your administrator password" className={field} />
        {error && <p role="alert">{error}</p>}
        <button disabled={busy} className="rounded-xl bg-accent-primary p-3 font-bold text-black">{busy ? 'Applying...' : 'Confirm action'}</button>
      </form>}
    </>}
  </section>;
}

export function AdminUsers({ owner, setAccess }) {
  const [query, setQuery] = useState({ page: 1 });
  const [id, setId] = useState('');
  const [data, setData] = useState(null);
  const [notice, setNotice] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new window.AbortController();
    setData(null);
    const timer = window.setTimeout(() => {
      apiClient.get('/admin/users' + (id ? '/' + id : ''), { signal: controller.signal, params: id ? undefined : query })
        .then(response => { if (!controller.signal.aborted) setData(response.data.data); })
        .catch(err => {
          if (controller.signal.aborted) return;
          if ([401, 403].includes(err.status)) setAccess('denied');
          else setData({ failed: true });
        });
    }, id ? 0 : 200);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [id, query, attempt, setAccess]);
  function filter(key, value) {
    setNotice('');
    setQuery(prev => ({ ...prev, page: 1, [key]: value || undefined }));
  }
  function close(message = '') {
    setNotice(message);
    setId('');
    setData(null);
    if (message) setQuery(prev => ({ ...prev, page: 1 }));
  }
  return <div className="space-y-4 ui-card p-4 sm:p-6">
    {!id && <>
      <h2 className="text-xl font-bold">Registered accounts</h2>
      <div className="flex flex-wrap items-center gap-3">
        <input className={field + ' flex-1 basis-52'} type="search" aria-label="Search accounts" placeholder="Name or email"
          maxLength={100} value={query.search ?? ''} onChange={e => filter('search', e.target.value)} />
        {['role', 'status'].map(key => <select key={key} className={field} aria-label={'Filter by ' + key}
          value={query[key] ?? ''} onChange={e => filter(key, e.target.value)}>
          <option value="">Any {key}</option>
          {(key === 'role' ? ['user', 'admin'] : ['active', 'disabled']).map(value => <option key={value}>{value}</option>)}
        </select>)}
        <label className={muted}><input type="checkbox" checked={!!query.pending}
          onChange={e => filter('pending', e.target.checked ? 'true' : '')} /> Deletion requests</label>
      </div>
    </>}
    {notice && <p role="status" className="text-emerald-300">{notice}</p>}
    {!data ? <LoadingState label="Loading accounts..." /> : data.failed ? <div>
      <LoadError message="Account data unavailable." retry={() => setAttempt(n => n + 1)} />
      {id && <button className={button} onClick={() => close()}>Back to users</button>}</div>
      : data.account ? <Account user={data.account} owner={owner} close={close} setAccess={setAccess} /> : <>
        <p className={muted}>{data.total} accounts found</p>
        {data.users.map(user => <button key={user.id} className="flex w-full flex-wrap items-center justify-between gap-3 rounded-xl bg-bg-primary p-4 text-left hover:text-accent-primary"
          onClick={() => { setData(null); setId(user.id); setNotice(''); }}>
          <span className="min-w-0 break-all"><strong>{user.fullName}</strong><span className={'block ' + muted}>{user.email}</span></span>
          <span className="text-sm">{user.role} | {user.status}{user.deletionRequestedAt && ' | Deletion requested'}</span>
        </button>)}
        <div className="flex justify-between">
          <button disabled={query.page <= 1} className={button} onClick={() => filter('page', query.page - 1)}>Previous</button>
          <button disabled={query.page >= data.pages} className={button} onClick={() => filter('page', query.page + 1)}>Next</button>
        </div>
      </>}
  </div>;
}
