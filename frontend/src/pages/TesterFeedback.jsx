import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AppLayout } from '../layouts/AppLayout';
import { LoadingState, LoadError } from '../components/common/RequestState';
import { discardMessage, useUnsavedChanges } from '../routes/useUnsavedChanges';
import { apiClient } from '../services/apiClient';

const labels = { new: 'Needs review', reviewing: 'In review', retest: 'Ready to retest', verified: 'Fix confirmed', passed: 'Passed' };
const outcomes = { passed: 'Completed easily', friction: 'Completed with difficulty', blocked: 'Could not finish' };
const priorities = ['', 'High', 'Normal', 'Low'];
const card = 'ui-card min-w-0 space-y-4 p-5';
const button = 'ui-button ui-secondary';

function useReports(url, setAccess) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  function refresh() {
    setError('');
    setData(null);
    setVersion(v => v + 1);
  }
  useEffect(() => {
    const controller = new window.AbortController();
    const { signal } = controller;
    apiClient.get(url, { signal }).then(result => {
      if (!signal.aborted) setData(result.data.data);
    }).catch(err => {
      if (signal.aborted) return;
      if (err.status === 403 && setAccess) setAccess('denied');
      else setError('Could not load feedback. Please try again.');
    });
    return () => controller.abort();
  }, [url, version, setAccess]);
  const fallback = error ? <LoadError message={error} retry={refresh} /> : <LoadingState label="Loading feedback..." />;
  return { data, refresh, fallback };
}

function Report({ report }) {
  return <div className="space-y-2 [overflow-wrap:anywhere]">
    <p className="font-bold text-accent-primary">{labels[report.status]}</p>
    <p>{outcomes[report.outcome]} · {report.device} · {report.browser}</p>
    {report.notes && <p>{report.notes}</p>}
    {report.retestNotes && <p>Last retest — {report.retestNotes}</p>}
    {report.response && <p>Team reply — {report.response}</p>}
  </div>;
}

function ResultForm({ scenario, report, admin, onSaved, onEdit }) {
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useUnsavedChanges(dirty);
  async function save(event) {
    event.preventDefault();
    const fields = Object.fromEntries(new window.FormData(event.currentTarget));
    if (!admin && fields.outcome !== 'passed' && !fields.notes.trim()) {
      return setError('Describe what made this task difficult.');
    }
    if (admin && !fields.response.trim()) return setError('Enter a reply for the tester.');
    setBusy(true);
    setError('');
    try {
      if (admin) {
        await apiClient.post('/admin/feedback/' + report._id, {
          ...fields, priority: Number(fields.priority), revision: report.revision,
        });
      } else if (report) {
        await apiClient.post('/feedback/' + report._id + '/retest', {
          resolved: fields.outcome === 'passed', notes: fields.notes, revision: report.revision,
        });
      } else await apiClient.post('/feedback', { ...fields, scenario });
      setDirty(false);
      onSaved();
    } catch (err) {
      setError(err.status === 409 ? 'This report changed. Refresh the page to see the latest version.' : 'Could not save. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }
  return <form onSubmit={save} onChange={() => { setDirty(true); onEdit?.(); }}>
    <fieldset disabled={busy} className="min-w-0 space-y-4">
      {admin ? <>
        <label className="block">Priority<select className="ui-field" name="priority" defaultValue={report.priority}>
          {priorities.slice(1).map((p, i) => <option value={i + 1} key={p}>{p}</option>)}
        </select></label>
        <label className="block">Next step<select className="ui-field" name="status">
          <option value="reviewing">Keep in review</option><option value="retest">Ask tester to retest</option>
        </select></label>
        <label className="block">Reply visible to tester<textarea className="ui-field" name="response" required maxLength={500} defaultValue={report.response} /></label>
      </> : <>
        {!report && <div className="grid gap-3 sm:grid-cols-2">
          <label>Device<select name="device" className="ui-field" required defaultValue="">
            <option value="" disabled>Choose device</option><option>Phone</option><option>Tablet</option><option>Desktop</option>
          </select></label>
          <label>Browser<select name="browser" className="ui-field" required defaultValue="">
            <option value="" disabled>Choose browser</option>{['Chrome', 'Edge', 'Safari', 'Firefox', 'Other'].map(b => <option key={b}>{b}</option>)}
          </select></label>
        </div>}
        <label className="block">Result<select name="outcome" className="ui-field" required defaultValue="">
          <option value="" disabled>Choose result</option>
          {report ? <><option value="passed">Fixed</option><option value="blocked">Still a problem</option></> :
            Object.entries(outcomes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></label>
        <label className="block">What happened? Include steps if you had trouble.
          <textarea name="notes" className="ui-field" rows={4} maxLength={1000} />
        </label>
        <p className="text-sm text-text-secondary">Reports are linked to your account and visible to administrators. Leave out passwords, personal details and health information.</p>
      </>}
      {error && <p role="alert">{error}</p>}
      <button className="ui-button ui-primary">{busy ? 'Saving...' : admin ? 'Save review' : report ? 'Submit retest' : 'Submit feedback'}</button>
    </fieldset>
  </form>;
}

export default function FeedbackPage() {
  const { data, refresh, fallback } = useReports('/feedback');
  const [selected, setSelected] = useState('Account');
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState('');
  const report = data?.reports.find(r => r.scenario === selected);
  return <AppLayout title="Tester feedback" activeItem="settings">
    <div className="mx-auto max-w-2xl space-y-5">
      <h1 className="text-2xl font-bold">Tester feedback</h1>
      <p>Choose a task, try it with sample data, then return here through Settings. Submit one result per task. Check back here for replies and fixes.</p>
      <p role="status">{notice}</p>
      {!data ? fallback : <section className={card}>
        <label className="block">Task · {data.reports.length} of {Object.keys(data.scenarios).length} submitted
          <select className="ui-field" value={selected} onChange={event => {
            if (editing && !window.confirm(discardMessage)) return;
            setEditing(false);
            setSelected(event.target.value);
            setNotice('');
          }}>
            {Object.keys(data.scenarios).map(name => {
              const entry = data.reports.find(r => r.scenario === name);
              return <option key={name} value={name}>{name}{entry && ' / ' + labels[entry.status]}</option>;
            })}
          </select>
        </label>
        <p>{data.scenarios[selected][0]}</p>
        <Link className={button} to={data.scenarios[selected][1]}>Open task</Link>
        {report && <Report report={report} />}
        {(!report || report.status === 'retest') && <ResultForm key={selected} scenario={selected} report={report}
          onEdit={() => setEditing(true)} onSaved={() => { setEditing(false); setNotice('Thank you. Your result was saved.'); refresh(); }} />}
      </section>}
    </div>
  </AppLayout>;
}

export function AdminFeedback({ setAccess }) {
  const [status, setStatus] = useState('new');
  const [page, setPage] = useState(1);
  const { data, refresh, fallback } = useReports('/admin/feedback?status=' + status + '&page=' + page, setAccess);
  if (!data) return fallback;
  return <section className="space-y-4">
    <h2 className="text-xl font-bold">Tester feedback</h2>
    <div className="flex flex-wrap gap-2">
      {Object.entries(labels).map(([key, label]) => <button key={key} aria-pressed={status === key}
        className={status === key ? 'ui-button ui-primary' : button}
        onClick={() => { setStatus(key); setPage(1); refresh(); }}>{label} ({data.counts[key] || 0})</button>)}
    </div>
    {!data.reports.length && <p role="status">No reports on this page.</p>}
    {data.reports.map(r => <article key={r._id} className={card}>
      <h3 className="font-bold">{r.scenario} · {priorities[r.priority]} priority · {new Date(r.createdAt).toLocaleDateString()}</h3>
      <Report report={r} />
      {['new', 'reviewing'].includes(status) && <ResultForm report={r} admin onSaved={refresh} />}
    </article>)}
    <div className="flex gap-3">
      <button disabled={page === 1} className={button} onClick={() => { setPage(page - 1); refresh(); }}>Previous</button>
      <button disabled={!data.more} className={button} onClick={() => { setPage(page + 1); refresh(); }}>Next</button>
    </div>
  </section>;
}
