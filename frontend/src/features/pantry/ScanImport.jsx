import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, PackagePlus } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { importScan, previewScanImport } from '../../services/pantryService';
import { locations, units, labelFor } from './options';

function ImportRow({ ingredient, row, matches, update }) {
  const id = 'import-' + row.index + '-';
  const same = matches.filter(batch => batch.normalizedName === ingredient.normalizedName);
  const compatible = same.filter(batch => batch.category === ingredient.category &&
    batch.storageLocation === row.storageLocation && batch.compatibleUnits.includes(row.unit) &&
    batch.expiryDate === (row.expiryDate || null));
  const change = key => e => update({ [key]: e.target.value, mergeInto: '' });

  return (
    <div className="rounded-2xl border border-border-primary bg-surface-primary p-4">
      <label className="flex cursor-pointer items-center gap-3 font-display font-bold">
        <input className="h-5 w-5 shrink-0 accent-accent-primary" type="checkbox" checked={row.selected}
          onChange={e => update({ selected: e.target.checked })} />
        <span className="min-w-0 break-words">{ingredient.name}</span>
      </label>
      {row.selected && (
        <div className="mt-4 grid grid-cols-2 gap-3 [color-scheme:dark] sm:grid-cols-4 [&_input]:min-w-0 [&_select]:min-w-0">
          <Input id={id + 'quantity'} label="Quantity" type="number" min="0" step="any" max="1000000"
            required placeholder="Enter amount" value={row.quantity} onChange={e => update({ quantity: e.target.value })} />
          <Select id={id + 'unit'} label="Unit" required value={row.unit} onChange={change('unit')}
            options={[{ value: '', label: 'Choose unit' }, ...units.filter(o => o.value)]} />
          <Select id={id + 'storage'} label="Storage" value={row.storageLocation} onChange={change('storageLocation')} options={locations} />
          <Input id={id + 'expiry'} label="Expiry date" type="date" value={row.expiryDate} onChange={change('expiryDate')} />
          {same.length > 0 && (
            <div className="col-span-full space-y-2">
              <p className="break-words text-xs leading-relaxed text-text-secondary">
                In your pantry: {same.map(batch => batch.quantity + ' ' + batch.unit + ' · ' +
                  labelFor(locations, batch.storageLocation) + ' · ' + (batch.expiryDate || 'No expiry date')).join(' / ')}
              </p>
              {compatible.length ? (
                <Select id={id + 'merge'} label="Add to" value={row.mergeInto}
                  onChange={e => update({ mergeInto: e.target.value })}
                  options={[{ value: '', label: 'New batch' }, ...compatible.map(batch => ({
                    value: batch.id,
                    label: 'Merge with ' + batch.name + ' (' + batch.quantity + ' ' + batch.unit + ')' +
                      (batch.purchaseDate ? ' · Purchased ' + batch.purchaseDate : '') +
                      (compatible.length > 1 ? ' · #' + batch.id.slice(-6) : ''),
                  }))]} />
              ) : (
                <p className="text-xs text-amber-300">Separate batch required. Merging needs the same category, storage and expiry date, with compatible units.</p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function ScanImport({ scan }) {
  const ingredients = scan.confirmedIngredients ?? [];
  const [done, setDone] = useState(scan.importedIndexes ?? []);
  const [rows, setRows] = useState(() => ingredients.map((ingredient, index) => ({
    index, selected: true, quantity: ingredient.quantity ?? '', unit: ingredient.unit ?? '',
    expiryDate: '', storageLocation: 'pantry', mergeInto: '',
  })));
  const [matches, setMatches] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const remaining = rows.filter(row => !done.includes(row.index));
  const selected = remaining.filter(row => row.selected);
  const editing = matches !== null && remaining.length > 0;

  async function preview() {
    setBusy(true);
    setNotice('');
    setError('');
    try {
      const data = await previewScanImport(scan.id);
      setDone(data.importedIndexes);
      setMatches(data.matches);
      setRows(prev => prev.map(row => ({ ...row, mergeInto: '' })));
    } catch (err) {
      setError(err.message || 'Could not check your pantry. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function submit(event) {
    event.preventDefault();
    if (busy || !selected.length) return;
    const invalid = selected.find(row => !(Number(row.quantity) > 0));
    if (invalid) return setError('Enter a positive quantity for ' + ingredients[invalid.index].name + '.');
    const items = selected.map(row => ({
      index: row.index, quantity: Number(row.quantity), unit: row.unit,
      storageLocation: row.storageLocation, expiryDate: row.expiryDate || null,
      ...(row.mergeInto ? { mergeInto: row.mergeInto } : {}),
    }));
    setBusy(true);
    setError('');
    try {
      const result = await importScan(scan.id, items);
      setDone(result.importedIndexes);
      setNotice(result.created + (result.created === 1 ? ' new batch · ' : ' new batches · ') + result.merged + ' merged · ' +
        (result.skipped + result.recovered) + ' already saved');
      setRows(prev => prev.map(row => ({ ...row, selected: true })));
    } catch (err) {
      setError((err.details?.[0]?.message || err.message || 'Import interrupted.') +
        ' Reopen the import to check saved items before retrying.');
    } finally {
      setMatches(null);
      setBusy(false);
    }
  }

  if (!ingredients.length) return null;
  return (
    <section className="space-y-4 rounded-3xl border border-border-primary bg-bg-secondary p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold">Pantry import</h2>
          <p role="status" className="mt-1 flex items-center gap-2 text-sm text-text-secondary">
            {!remaining.length && <CheckCircle2 size={16} className="text-success" />}
            {done.length} of {rows.length} added to pantry
          </p>
        </div>
        {!editing && remaining.length > 0 && (
          <Button icon={PackagePlus} disabled={busy} onClick={preview}>{busy ? 'Checking pantry…' : 'Add to Pantry'}</Button>
        )}
      </div>
      {notice && <p className="text-sm text-success">{notice}</p>}
      {editing && (
        <form onSubmit={submit}>
          <fieldset className="min-w-0 space-y-4" disabled={busy}>
            <p className="text-sm text-text-secondary">Check quantities and units before saving. Expiry dates are optional. Unchecked ingredients stay available for later.</p>
            {remaining.map(row => (
              <ImportRow key={row.index} ingredient={ingredients[row.index]} row={row} matches={matches}
                update={patch => setRows(prev => prev.map(r => r.index === row.index ? { ...r, ...patch } : r))} />
            ))}
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="ghost" onClick={() => { setMatches(null); setError(''); }}>Cancel</Button>
              <Button type="submit" disabled={!selected.length || busy}>
                {busy ? 'Saving…' : 'Import selected (' + selected.length + ')'}
              </Button>
            </div>
          </fieldset>
        </form>
      )}
      {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
      <Link to="/app/pantry" className="inline-block text-sm font-semibold text-accent-primary hover:underline">View My Pantry</Link>
    </section>
  );
}
