import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { confirmConsumption, pantryReview } from '../../services/cooking';

const button = 'ui-button ui-primary';
const amount = n => Number(n.toPrecision(8));

export function PantryReview({ id }) {
  const [plan, setPlan] = useState(null);
  const [indices, setIndices] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    const controller = new window.AbortController();
    pantryReview(id, controller.signal).then(result => {
      if (controller.signal.aborted) return;
      setPlan(result);
      setIndices(result.rows?.flatMap((row, i) => row.allocations.length && !row.optional ? [i] : []) ?? []);
    }).catch(() => { if (!controller.signal.aborted) setError('Could not load pantry usage.'); });
    return () => controller.abort();
  }, [id, attempt]);

  async function confirm() {
    if (busy) return;
    setBusy(true);
    try {
      setPlan(await confirmConsumption(id, { revision: plan.revision,
        indices: plan.status === 'preview' ? indices : undefined }));
    } catch (err) {
      setError(err.status === 409 ? 'Stock or session changed. Review the latest amounts.' :
        'Update unconfirmed. Reload to check which batches were updated.');
    } finally {
      setBusy(false);
    }
  }
  if (error) return <p role="alert">{error} <button className="underline" onClick={() => {
    setError(''); setPlan(null); setAttempt(value => value + 1);
  }}>Reload pantry review</button></p>;
  if (!plan) return <p>Checking pantry…</p>;
  if (hidden) return <button className="text-accent-primary" onClick={() => setHidden(false)}>Review pantry usage</button>;
  const done = plan.status === 'done';
  const pending = plan.status === 'pending';
  return <section className="mx-auto max-w-xl space-y-3 rounded-2xl bg-bg-primary p-4 text-left text-sm">
    <h3 className="text-lg font-bold">{done ? 'Pantry update summary' : pending ? 'Interrupted pantry update' : 'Review pantry usage'}</h3>
    {plan.rows ? <>
      <p>Uncheck ingredients you skipped or substituted. Only the listed amounts will be deducted, starting with the earliest expiry.</p>
      <fieldset disabled={busy} className="min-w-0 divide-y divide-border-primary">
        {plan.rows.map((row, i) => <label key={i} className="flex items-start gap-3 py-3">
          <input type="checkbox" className="size-5 shrink-0 accent-accent-primary" checked={indices.includes(i)}
            disabled={!row.allocations.length} onChange={event => setIndices(event.target.checked
              ? [...indices, i] : indices.filter(index => index !== i))} />
          <span className="min-w-0 break-words">
            <strong>{row.name} · {amount(row.required)} {row.unit}{row.optional && ' (optional)'}</strong>
            {row.allocations.map(batch => <span key={batch._id} className="block text-text-secondary">
              Use {amount(batch.amount)} {batch.unit} from {batch.location}{batch.expiry && ' · expires ' + batch.expiry}
            </span>)}
            {!!row.missing && <span className="block text-amber-200">{amount(row.missing)} {row.unit} unavailable</span>}
          </span>
        </label>)}
      </fieldset>
    </> : <ul>{plan.batches.map((row, i) => <li key={i} className="break-words py-1">
      {row.name} · {row.location} · {done && !row.applied ? 'Skipped because stock changed' :
        amount(row.before) + ' → ' + amount(row.after) + ' ' + row.unit}
    </li>)}</ul>}
    {done ? <Link className="text-accent-primary" to="/app/pantry">View pantry</Link> :
      <div className="flex flex-wrap items-center gap-4">
        <button className={button} disabled={busy || (!pending && !indices.length)} onClick={confirm}>
          {busy ? 'Updating…' : pending ? 'Resume pantry update' : 'Confirm deduction'}
        </button>
        {!pending && <button disabled={busy} onClick={() => setHidden(true)}>Skip for now</button>}
      </div>}
  </section>;
}
