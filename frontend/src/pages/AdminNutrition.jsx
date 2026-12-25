import { useEffect, useState } from 'react';
import { apiClient } from '../services/apiClient';

const path = '/admin/nutrition';
const field = 'ui-field mt-1';
const button = 'ui-button ui-secondary';
const grid = 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3';
const nutrients = [
  ['caloriesKcal', 'Calories', 'kcal', 1000], ['proteinG', 'Protein', 'g', 100],
  ['carbsG', 'Carbs', 'g', 100], ['fatG', 'Fat', 'g', 100],
  ['fiberG', 'Fiber', 'g', 100, true], ['sodiumMg', 'Sodium', 'mg', 100000, true],
];
const numeric = value => value === '' ? null : Number(value);

function NutritionForm({ item, close, setAccess }) {
  const { record, defaults, name } = item;
  const [values, setValues] = useState({ ...record?.per100g, ...record?.weights, ...record?.source,
    match: record?.source.match ?? 'reference', preview: 100 });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  function bind(key) {
    return { className: field, value: values[key] ?? '', onChange: e => setValues({ ...values, [key]: e.target.value }) };
  }
  const number = key => numeric(values[key] ?? '');
  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await apiClient.post(path, {
        name, revision: record ? record.revision ?? 0 : null,
        per100g: Object.fromEntries(nutrients.map(([key]) => [key, number(key)])),
        weights: { piece: number('piece'), cup: number('cup') },
        source: { food: values.food, url: values.url, match: values.match },
      });
      close(true);
    } catch (err) {
      if (err.status === 403) setAccess('denied');
      setError(err.details?.map(detail => detail.message).join(' ') || err.message || 'Save failed.');
      setSaving(false);
    }
  }
  return <form onSubmit={submit}><fieldset disabled={saving} className="min-w-0 space-y-5">
    <h2 className="break-words text-xl font-bold">{name} / per 100 g</h2>
    <p className="text-sm text-text-secondary">Leave unknown fiber and sodium blank. Zero means a measured zero.</p>
    <div className={grid}>{nutrients.map(([key, label, unit, max, optional]) =>
      <label key={key}>{label} ({unit})<input type="number" step="any" min="0" max={max} required={!optional} {...bind(key)} /></label>)}</div>
    <h3 className="font-semibold">Portion overrides</h3>
    <p className="text-sm text-text-secondary">Leave blank to use the displayed defaults. One cup is 240 ml. Cup weight also applies to spoon and liquid measures.</p>
    <div className={grid}>{['piece', 'cup'].map(key => <label key={key}>Grams per {key}
      <input type="number" step="any" min="0.000001" max="100000" placeholder={defaults[key] == null ? 'Unknown' : String(+defaults[key].toFixed(3))} {...bind(key)} />
    </label>)}</div>
    <div className="space-y-3 rounded-2xl bg-bg-primary p-4">
      <label className="block max-w-48">Preview grams<input type="number" min="0.01" max="100000" step="any" required {...bind('preview')} /></label>
      <div className={grid} aria-live="polite">{nutrients.map(([key, label, unit]) =>
        <div key={key}><span className="block text-sm text-text-secondary">{label}</span>
          <strong>{number(key) === null || !number('preview') ? 'Unknown' : +(number(key) * number('preview') / 100).toFixed(3) + ' ' + unit}</strong></div>)}</div>
    </div>
    <div className={grid}>
      <label>Source food<input required maxLength={500} {...bind('food')} /></label>
      <label>Source URL<input type="url" required maxLength={2048} placeholder="https://" {...bind('url')} /></label>
      <label>Match type<select {...bind('match')}><option value="reference">Reference</option>
        <option value="product">Product label</option><option value="proxy">Similar food</option></select></label>
    </div>
    {error && <p role="alert">{error}</p>}
    <div className="flex flex-wrap gap-2"><button className={button + ' bg-accent-primary text-black'}>{saving ? 'Saving...' : 'Save nutrition'}</button>
      <button type="button" className={button} onClick={() => close(false)}>Cancel</button></div>
  </fieldset></form>;
}

export function AdminNutrition({ setAccess }) {
  const [items, setItems] = useState(null);
  const [selected, setSelected] = useState(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('All');
  const [reload, setReload] = useState(0);
  const [status, setStatus] = useState('');
  useEffect(() => {
    const controller = new window.AbortController();
    apiClient.get(path, { signal: controller.signal }).then(response => setItems(response.data.data.items))
      .catch(err => {
        if (controller.signal.aborted) return;
        if (err.status === 403) setAccess('denied');
        else setStatus('Could not load nutrition records.');
      });
    return () => controller.abort();
  }, [reload, setAccess]);
  function close(saved) {
    setSelected(null);
    if (saved) {
      setQuery(selected.name);
      setFilter('All');
      setStatus('Nutrition saved.');
      setItems(null);
      setReload(value => value + 1);
    }
  }
  const matches = items?.filter(({ name, record }) => name.toLowerCase().includes(query.trim().toLowerCase())
    && (filter === 'All' || (filter === 'Missing' ? !record : record?.source.match === filter)));
  return <section className="min-w-0 space-y-4 ui-card p-5">
    {selected ? <NutritionForm item={selected} close={close} setAccess={setAccess} /> : <>
      <h2 className="text-xl font-bold">Nutrition database</h2>
      <p role="status">{status}</p>
      {!items ? <button className={button} onClick={() => setReload(reload + 1)}>Reload records</button> : <>
        <p>{items.filter(item => item.record).length} of {items.length} ingredients have nutrition data.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <label>Find nutrition record<input type="search" className={field} value={query} onChange={e => setQuery(e.target.value)} /></label>
          <label>Show records<select className={field} value={filter} onChange={e => setFilter(e.target.value)}>
            {['All', 'Missing', 'reference', 'product', 'proxy'].map(value => <option key={value}>{value}</option>)}
          </select></label>
        </div>
        {!matches.length && <p>No matching ingredients.</p>}
        <div className="max-h-[55vh] overflow-auto">{matches.map(item => <button key={item.name}
          aria-label={(item.record ? 'Edit ' : 'Add ') + item.name}
          className="flex w-full items-center justify-between gap-3 border-b border-border-primary py-3 text-left hover:text-accent-primary"
          onClick={() => { setSelected(item); setStatus(''); }}>
          <span className="min-w-0 break-words"><strong>{item.name}</strong><span className="block text-sm text-text-secondary">
            {item.record ? item.record.per100g.caloriesKcal + ' kcal / 100 g - ' + item.record.source.match : 'Missing nutrition data'}</span></span>
          {item.record ? 'Edit' : 'Add'}
        </button>)}</div>
      </>}
    </>}
  </section>;
}
