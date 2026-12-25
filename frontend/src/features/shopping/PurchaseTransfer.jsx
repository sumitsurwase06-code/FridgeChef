import { useLayoutEffect, useRef, useState } from 'react';
import { locations, labelFor } from '../pantry/options';
import { transferPurchases } from '../../services/shoppingLists';

export function PurchaseTransfer({ list, close, complete, reload }) {
  const dialog = useRef(null);
  const rows = list.items.filter(row => row.purchased && !row.transferred);
  const [selected, setSelected] = useState(() => rows.map(row => row.id));
  const [location, setLocation] = useState('pantry');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  useLayoutEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);

  async function submit(event) {
    event.preventDefault();
    if (busy || !selected.length || failed) return;
    setBusy(true);
    try {
      const updated = await transferPurchases(list.id, {
        revision: list.revision, itemIds: selected, storageLocation: location,
      });
      complete(updated, selected.length);
    } catch {
      setBusy(false);
      setFailed(true);
    }
  }

  return <dialog ref={dialog} aria-labelledby="transfer-title" onCancel={event => { event.preventDefault(); if (!busy) close(); }}
    className="ui-dialog w-[min(94vw,30rem)] p-5 text-sm">
    <form onSubmit={submit}>
      <fieldset disabled={busy} className="min-w-0 space-y-4">
        <h2 id="transfer-title" className="text-xl font-bold">Transfer purchases</h2>
        <p>Review all checked groceries, including hidden items. Each selection creates a separate pantry batch and stays checked here.</p>
        <label className="block">Store in
          <select className="mt-1 w-full rounded-xl bg-bg-primary p-3" value={location} onChange={event => setLocation(event.target.value)}>
            {locations.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
        <button type="button" className="text-accent-primary" onClick={() => setSelected(selected.length ? [] : rows.map(row => row.id))}>
          {selected.length ? 'Clear selection' : 'Select all'}
        </button>
        <div className="max-h-[35dvh] divide-y divide-border-primary overflow-y-auto">
          {rows.map(row => <label key={row.id} className="flex cursor-pointer items-center gap-3 py-3">
            <input type="checkbox" className="size-5 shrink-0 accent-accent-primary" checked={selected.includes(row.id)}
              onChange={event => setSelected(event.target.checked ? [...selected, row.id] : selected.filter(id => id !== row.id))} />
            <span className="min-w-0 flex-1 break-words">{row.name}
              {row.transferLocation && <small className="block">Resume in {labelFor(locations, row.transferLocation)}</small>}
            </span>
            <strong>{row.quantity} {row.unit}</strong>
          </label>)}
        </div>
        {failed && <p role="alert">Transfer unconfirmed. Reload and review purchases before retrying. <button type="button" className="underline" onClick={reload}>Reload list</button></p>}
        <div className="flex flex-wrap justify-end gap-4">
          <button type="button" onClick={close}>Cancel</button>
          <button className="rounded-xl bg-accent-primary px-4 py-3 font-bold text-black disabled:opacity-50" disabled={failed || !selected.length}>
            {busy ? 'Transferring…' : 'Add to pantry (' + selected.length + ')'}
          </button>
        </div>
      </fieldset>
    </form>
  </dialog>;
}
