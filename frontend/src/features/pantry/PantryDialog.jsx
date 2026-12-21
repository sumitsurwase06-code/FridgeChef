import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Button } from '../../components/ui/Button';
import { IconButton } from '../../components/ui/IconButton';
import { categories, units, locations, wasteReasons, labelFor } from './options';

export function PantryDialog({ mode, item, onClose, onSubmit }) {
  const dialog = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const deleting = mode === 'delete';
  const reducing = mode === 'consume' || mode === 'waste';
  const moving = mode === 'move';
  const title = {
    add: 'Add ingredient', edit: 'Edit ingredient', delete: 'Delete ingredient',
    consume: 'Mark as consumed', waste: 'Record waste', move: 'Move batch',
  }[mode];

  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    el.querySelector(deleting ? '[data-cancel]' : 'input, select').focus();
    return () => el.close();
  }, [deleting]);

  function field(name, fallback = '') {
    return { name, id: 'pantry-' + name, defaultValue: item?.[name] ?? fallback };
  }

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const values = Object.fromEntries(new window.FormData(event.currentTarget));
    if (reducing) {
      values.action = mode;
      values.quantity = Number(values.quantity);
      if (values.quantity <= 0 || values.quantity > item.quantity) {
        return setError('Enter a positive amount up to the available quantity.');
      }
    } else if (moving) {
      if (values.storageLocation === item.storageLocation) return onClose();
    } else if (!deleting) {
      values.name = values.name.trim();
      if (!values.name) return setError('Enter an ingredient name.');
      values.quantity = Number(values.quantity);
      if (!item && values.quantity <= 0) return setError('Enter a quantity greater than zero.');
      values.lowStockThreshold = values.lowStockThreshold === '' ? null : Number(values.lowStockThreshold);
      values.purchaseDate ||= null;
      values.expiryDate ||= null;
      if (values.purchaseDate && values.expiryDate && values.purchaseDate > values.expiryDate) {
        return setError('Expiry date cannot be before purchase date.');
      }
      if (item) {
        for (const key of Object.keys(values)) {
          if (values[key] === item[key]) delete values[key];
        }
        if (!Object.keys(values).length) return onClose();
      }
    }
    setBusy(true);
    try {
      await onSubmit(values);
    } catch (err) {
      setError(err.details?.[0]?.message || err.message || 'Could not save this change.');
      setBusy(false);
    }
  }

  return (
    <dialog ref={dialog} aria-labelledby="pantry-title"
      onCancel={e => { e.preventDefault(); if (!busy) onClose(); }}
      className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto overscroll-contain rounded-3xl border border-border-primary bg-surface-primary p-5 text-text-primary shadow-2xl backdrop:bg-black/75 backdrop:backdrop-blur-sm sm:p-7">
      <div className="mb-5 flex items-center justify-between">
        <h2 id="pantry-title" className="font-display text-xl font-bold">{title}</h2>
        <IconButton icon={X} label="Close dialog" onClick={onClose} disabled={busy} />
      </div>
      <form onSubmit={submit}>
        {reducing || moving ? (
          <fieldset disabled={busy} className="min-w-0 space-y-4">
            <p className="break-words text-sm text-text-secondary">
              <strong className="text-text-primary">{item.name}</strong> · {item.quantity} {item.unit} in {labelFor(locations, item.storageLocation)}
            </p>
            {moving ? (
              <Select {...field('storageLocation')} label="Move to" options={locations} />
            ) : (
              <>
                <Input {...field('quantity')} label={'Amount (' + item.unit + ')'} type="number" required min="0" max={item.quantity} step="any" />
                {mode === 'waste' && (
                  <Select name="reason" id="waste-reason" label="Reason" required
                    options={[{ value: '', label: 'Choose a reason' }, ...wasteReasons]} />
                )}
                <p className="text-xs text-text-secondary">
                  This amount will be deducted from your stock. {mode === 'waste' && 'The waste record stays in your history even if you delete this batch.'}
                </p>
              </>
            )}
          </fieldset>
        ) : deleting ? (
          <p className="break-words text-sm text-text-secondary">
            Remove <strong className="text-text-primary">{item.name}</strong> ({item.quantity} {item.unit}) from your pantry? This cannot be undone.
          </p>
        ) : (
          <fieldset disabled={busy} className="grid min-w-0 grid-cols-2 gap-4 [color-scheme:dark] [&_input]:min-w-0 [&_select]:min-w-0">
            <div className="col-span-2">
              <Input {...field('name')} label="Ingredient name" required maxLength={80} placeholder="e.g. Tomato" />
            </div>
            <Input {...field('quantity', 1)} label="Quantity" type="number" required min="0" max="1000000" step="any" />
            <Select {...field('unit', 'piece')} label="Unit" options={units.filter(o => o.value)} />
            <Select {...field('category', 'other')} label="Category" options={categories} />
            <Select {...field('storageLocation', 'pantry')} label="Storage" options={locations} />
            <div className="col-span-2 grid gap-4 sm:grid-cols-2">
              <Input {...field('purchaseDate')} label="Purchase date" type="date" />
              <Input {...field('expiryDate')} label="Expiry date" type="date" />
            </div>
            <div className="col-span-2">
              <Input {...field('lowStockThreshold')} label="Low stock at or below" type="number" min="0" max="1000000" step="any" placeholder="Optional, in the selected unit" />
            </div>
            <div className="col-span-2">
              <Input {...field('notes')} label="Notes" maxLength={500} placeholder="Optional" />
            </div>
          </fieldset>
        )}
        {error && <p role="alert" className="mt-4 text-sm text-red-300">{error}</p>}
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <Button data-cancel variant="ghost" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button type="submit" disabled={busy} variant={deleting ? 'secondary' : 'primary'}
            className={deleting ? 'border-red-400/50 !text-red-300' : ''}>
            {busy ? 'Working…' : deleting ? 'Delete' : mode === 'edit' ? 'Save changes' : title}
          </Button>
        </div>
      </form>
    </dialog>
  );
}
