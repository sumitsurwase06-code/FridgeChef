import { useEffect, useState } from 'react';
import { apiClient } from '../services/apiClient';

const url = '/admin/ingredients';
const field = 'ui-field mt-1';
const button = 'ui-button ui-secondary';
const primary = button + ' bg-accent-primary text-black';
const empty = { name: '', category: 'other', unit: '', aliases: [], fixed: [], swaps: [], disabled: [] };

export function AdminIngredients({ setAccess }) {
  const [data, setData] = useState(null);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [draft, setDraft] = useState(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const controller = new window.AbortController();
    apiClient.get(url, { signal: controller.signal }).then(response => setData(response.data.data))
      .catch(error => {
        if (controller.signal.aborted) return;
        if (error.status === 403) setAccess('denied');
        else setMessage('Could not load ingredients.');
      });
    return () => controller.abort();
  }, [refresh, setAccess]);

  function open(item) {
    setMessage('');
    setDraft(item && { ...item, create: item === empty, aliases: item.aliases.join(', ') });
  }
  function bind(key) {
    return { value: draft[key] || '', onChange: event => setDraft({ ...draft, [key]: event.target.value }) };
  }
  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    const { create, name, category, unit, aliases, disabled } = draft;
    try {
      await apiClient.post(url, { revision: data.revision, create, name, category, unit: unit || null,
        aliases: aliases.split(',').map(value => value.trim()).filter(Boolean), disabled });
      setSearch(name.trim());
      setCategory('');
      setDraft(null);
      setData(null);
      setRefresh(value => value + 1);
      setMessage('Ingredient saved.');
    } catch (error) {
      if (error.status === 403) setAccess('denied');
      else setMessage(error.details?.[0]?.message || error.message || 'Could not save ingredient.');
    } finally { setBusy(false); }
  }

  const matches = data?.items.filter(item => (!category || item.category === category) &&
    [item.name, ...item.fixed, ...item.aliases].some(text => text.toLowerCase().includes(search.trim().toLowerCase())));
  return <section className="min-w-0 space-y-4 ui-card p-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-xl font-bold">{draft ? draft.create ? 'New ingredient' : 'Edit ingredient' : 'Ingredient directory'}</h2>
      {data && !draft && <button className={primary} onClick={() => open(empty)}>New ingredient</button>}
    </div>
    <p role="status" className="break-words">{message}</p>
    {!data ? message === 'Could not load ingredients.' ?
      <button className={button} onClick={() => setRefresh(refresh + 1)}>Retry</button> : 'Loading ingredients...'
    : draft ? <form onSubmit={save}><fieldset disabled={busy} className="min-w-0 space-y-4">
      <label className="block">Ingredient name<input className={field} required maxLength={80} readOnly={!draft.create} {...bind('name')} /></label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label>Category<select className={field} {...bind('category')}>{data.categories.map(c => <option key={c}>{c}</option>)}</select></label>
        <label>Default recipe unit<select className={field} {...bind('unit')}><option value="">Keep selected unit</option>
          {data.units.map(u => <option key={u}>{u}</option>)}</select></label>
      </div>
      {!!draft.fixed.length && <p>Built-in aliases include {draft.fixed.join(', ')}.</p>}
      <label className="block">Additional aliases<input className={field} placeholder="Separate names with commas" {...bind('aliases')} /></label>
      <p className="text-sm text-text-secondary">Use equivalent names only. Aliases affect pantry matching and scans for everyone.</p>
      {!!draft.swaps.length && <fieldset><legend>Suggest these substitutes when compatible</legend>
        {draft.swaps.map(name => <label className="block py-1" key={name}>
          <input type="checkbox" checked={!draft.disabled.includes(name)} onChange={e => setDraft({ ...draft,
            disabled: e.target.checked ? draft.disabled.filter(value => value !== name) : [...draft.disabled, name] })} /> {name}
        </label>)}</fieldset>}
      <div className="flex gap-2"><button className={primary}>Save ingredient</button>
        <button type="button" className={button} onClick={() => open(null)}>Cancel</button></div>
    </fieldset></form> : <>
      <div className="grid gap-3 sm:grid-cols-2">
        <label>Search ingredients<input type="search" className={field} value={search} placeholder="Name or alias" onChange={e => setSearch(e.target.value)} /></label>
        <label>Filter category<select className={field} value={category} onChange={e => setCategory(e.target.value)}>
          <option value="">All categories</option>{data.categories.map(c => <option key={c}>{c}</option>)}</select></label>
      </div>
      <p>{matches.length} results</p>
      <div className="max-h-[55vh] overflow-auto">{matches.map(item => <button key={item.name} onClick={() => open(item)}
        className="flex w-full items-center justify-between gap-3 border-b border-border-primary py-3 text-left hover:text-accent-primary">
        <span className="min-w-0 break-words"><strong>{item.name}</strong>
          <span className="block text-sm text-text-secondary">{[item.category, item.unit, ...item.fixed, ...item.aliases].filter(Boolean).join(' / ')}</span>
        </span>Edit</button>)}</div>
    </>}
  </section>;
}
