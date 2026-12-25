import { useEditorClose } from '../../routes/useUnsavedChanges';
import { useLayoutEffect, useRef, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { categories, units } from '../pantry/options';

const field = 'ui-field mt-1';

export function ShoppingEditor({ kind, current, close, save }) {
  const dialog = useRef(null);
  const requestClose = useEditorClose(dialog, close);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const item = kind === 'item';
  const title = item ? (current ? 'Edit item' : 'Add item') : (current ? 'Rename list' : 'Create list');
  useLayoutEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const fields = Object.fromEntries(new window.FormData(event.currentTarget));
    fields.name = fields.name.trim();
    if (!fields.name) return setError('Enter a name.');
    if (item) {
      if (!fields.category) delete fields.category;
      fields.quantity = Number(fields.quantity);
      if (fields.quantity <= 0) return setError('Quantity must be greater than zero.');
    }
    setBusy(true);
    setError('');
    try {
      await save(fields);
    } catch (err) {
      setError(err.status === 409 ? 'This list is full. Remove items before adding more.'
        : err.status === 404 ? 'This list or item was removed. Refresh the page.'
          : 'Could not save. Check your connection and try again.');
      setBusy(false);
    }
  }

  return <dialog ref={dialog} aria-labelledby="shopping-title" onCancel={e => { e.preventDefault(); if (!busy) requestClose(); }}
    className="ui-dialog w-[min(94vw,28rem)] p-5 text-sm">
    <form onSubmit={submit}>
      <fieldset disabled={busy} className="min-w-0 space-y-4">
        <h2 id="shopping-title" className="text-xl font-bold">{title}</h2>
        <label className="block">{item ? 'Item name' : 'List name'}
          <input className={field} name="name" defaultValue={current?.name} required maxLength={80} placeholder={item ? 'e.g. Tomatoes' : 'e.g. Weekly groceries'} />
        </label>
        {item && <>
          <div className="grid grid-cols-2 gap-3">
            <label className="min-w-0">Quantity
              <input className={field} name="quantity" type="number" inputMode="decimal" required min="0" max="1000000" step="any" defaultValue={current?.quantity ?? 1} />
            </label>
            <label className="min-w-0">Unit
              <select className={field} name="unit" defaultValue={current?.unit ?? 'piece'}>
                {units.filter(unit => unit.value).map(unit => <option key={unit.value} value={unit.value}>{unit.label}</option>)}
              </select>
            </label>
          </div>
          <label className="block">Category
            <select className={field} name="category" defaultValue={current ? current.category ?? 'other' : ''}>
              {!current && <option value="">Automatic based on name</option>}
              {categories.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </label>
          {!current && <p className="text-sm text-text-secondary">Matching items still to buy will be combined when their units are compatible.</p>}
          <label className="block">Notes (optional)
            <textarea name="notes" className={field} rows={2} maxLength={500} defaultValue={current?.notes} />
          </label>
        </>}
        {error && <p role="alert" className="text-red-300">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="ghost" onClick={requestClose}>Cancel</Button>
          <Button type="submit">{busy ? 'Saving…' : current ? 'Save changes' : title}</Button>
        </div>
      </fieldset>
    </form>
  </dialog>;
}
