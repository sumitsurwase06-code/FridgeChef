import { LoadingState, LoadError } from '../components/common/RequestState';
import { useEffect, useRef, useState } from 'react';
import { Plus, Pencil, ArrowUp, ArrowDown, Trash2 } from 'lucide-react';
import { apiClient } from '../services/apiClient';
import { RecipePhoto } from '../features/recipes/RecipePhoto';

const panel = 'min-w-0 space-y-5 ui-card p-4 sm:p-6';
const field = 'ui-field';
const button = 'ui-button ui-secondary';
const primary = button + ' bg-accent-primary text-black';
const row = 'flex flex-wrap items-center gap-2';
const ingredient = () => ({ name: '', quantity: 1, unit: 'piece', category: 'other', optional: false, notes: '' });
const blank = () => ({ title: '', summary: '', slug: '', cuisine: 'Indian', difficulty: 'beginner',
  diet: 'vegetarian', servings: 2, prepMinutes: 10, cookMinutes: 0, ingredients: [ingredient()], steps: [''], allergens: [] });

function Select({ label, options, value, change, any }) {
  return <label className="min-w-0 text-sm">{label}
    <select className={field} value={value} onChange={e => change(e.target.value)}>
      {any && <option value="">All</option>}
      {options.map(opt => <option key={opt}>{opt}</option>)}
    </select>
  </label>;
}

function Controls({ name, index, rows, update }) {
  function move(delta) {
    const next = [...rows];
    next.splice(index + delta, 0, ...next.splice(index, 1));
    update(next);
  }
  return <div className={row}>
    <strong className="mr-auto">{name} {index + 1}</strong>
    <button type="button" aria-label={'Move ' + name + ' up'} className={button} disabled={!index} onClick={() => move(-1)}><ArrowUp size={15} /></button>
    <button type="button" aria-label={'Move ' + name + ' down'} className={button} disabled={index === rows.length - 1} onClick={() => move(1)}><ArrowDown size={15} /></button>
    <button type="button" aria-label={'Remove ' + name} className={button} disabled={rows.length === 1}
      onClick={() => update(rows.filter((_, i) => i !== index))}><Trash2 size={15} /></button>
  </div>;
}

function Editor({ initial, options, close, setAccess }) {
  const [form, setForm] = useState(initial);
  const [allergens, setAllergens] = useState(initial.allergens.join(', '));
  const [file, setFile] = useState(null);
  const [url, setUrl] = useState('');
  const [remove, setRemove] = useState(false);
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!file) { setUrl(''); return; }
    const src = window.URL.createObjectURL(file);
    setUrl(src);
    return () => window.URL.revokeObjectURL(src);
  }, [file]);
  function change(key, value) {
    setForm(old => ({ ...old, [key]: value }));
  }
  function editRow(key, i, value) {
    change(key, form[key].map((item, j) => j === i ? value : item));
  }
  function input(key, label, min, max) {
    return <label className="min-w-0 text-sm">{label}<input className={field} required type="number" min={min} max={max}
      value={form[key]} onChange={e => change(key, e.target.value)} /></label>;
  }
  const total = Number(form.prepMinutes) + Number(form.cookMinutes);
  const tags = [...new Set(allergens.split(',').map(v => v.trim()).filter(Boolean))];
  function review(event) {
    event.preventDefault();
    if (!total) return setError('Enter at least one minute of preparation or cooking time.');
    if (form.ingredients.every(item => item.optional)) return setError('Include at least one required ingredient.');
    if (tags.length > 30 || tags.some(tag => tag.length > 60)) return setError('Use up to 30 allergens of 60 characters each.');
    if (file && file.size > options.maxMB * 1048576) return setError('Choose a smaller image.');
    setError('');
    setPreview(true);
    window.scrollTo(0, 0);
  }
  async function save(status) {
    if (busy) return;
    if (initial.status === 'published' && status === 'draft' && !window.confirm('Unpublish this recipe and save your edits as a draft?')) return;
    setBusy(true);
    setError('');
    const payload = {
      title: form.title, slug: form.slug.trim() || undefined, summary: form.summary, cuisine: form.cuisine,
      difficulty: form.difficulty, diet: form.diet, servings: Number(form.servings),
      prepMinutes: Number(form.prepMinutes), cookMinutes: Number(form.cookMinutes),
      ingredients: form.ingredients.map(({ name, quantity, unit, category, notes, optional }) =>
        ({ name, quantity: Number(quantity), unit, category, notes, optional })),
      steps: form.steps, allergens: tags, status, version: initial.version,
      removePhoto: remove && !file ? true : undefined,
    };
    let data = payload;
    if (file) {
      data = new window.FormData();
      data.append('recipe', JSON.stringify(payload));
      data.append('image', file);
    }
    try {
      await apiClient.request({ method: initial.id ? 'patch' : 'post', url: '/recipes' + (initial.id ? '/' + initial.id : ''),
        data, headers: file ? { 'Content-Type': 'multipart/form-data' } : undefined, timeout: 30000 });
      close(status);
    } catch (err) {
      if (err.status === 403) setAccess('denied');
      else setError(err.details?.map(item => item.field + ' - ' + item.message).join(' ') || err.message || 'Save failed. Check the catalog before retrying.');
    } finally { setBusy(false); }
  }

  const photo = <div className="h-48 overflow-hidden rounded-2xl bg-bg-primary">
    {url ? <img src={url} className="h-full w-full object-cover" alt="Selected recipe" />
      : <RecipePhoto recipe={remove ? { slug: initial.slug } : initial} />}
  </div>;
  if (preview) return <article className={panel + ' mx-auto max-w-3xl break-words'}>
    <p className="font-bold text-accent-primary">Recipe preview</p>
    {photo}
    <h2 className="text-3xl font-bold">{form.title}</h2>
    <p>{form.cuisine} | {form.diet} | {form.difficulty} | Serves {form.servings} | {total} min</p>
    <p>{form.summary}</p>
    <h3 className="font-bold">Ingredients</h3>
    <ul>{form.ingredients.map((item, i) => <li key={i} className="border-b border-border-primary py-2">
      {item.quantity} {item.unit} {item.name}{item.optional && ' (optional)'} {item.notes}</li>)}</ul>
    <p className="text-amber-200">Allergens: {tags.join(', ') || 'None declared'}</p>
    <ol className="list-decimal space-y-3 pl-5">{form.steps.map((step, i) => <li key={i}>{step}</li>)}</ol>
    {error && <p role="alert" className="text-red-300">{error}</p>}
    <div className={row}>
      <button className={button} disabled={busy} onClick={() => { setError(''); setPreview(false); }}>Back to editor</button>
      <button className={button} disabled={busy} onClick={() => save('draft')}>{initial.status === 'published' ? 'Unpublish' : 'Save draft'}</button>
      <button className={primary} disabled={busy} onClick={() => save('published')}>{initial.status === 'published' ? 'Update published recipe' : 'Publish recipe'}</button>
    </div>
  </article>;

  return <form className={panel} onSubmit={review}>
    <div className={row}><h2 className="mr-auto text-xl font-bold">{initial.id ? 'Edit recipe' : 'New recipe'}</h2>
      <button type="button" className={button} onClick={() => { if (window.confirm('Discard your edits?')) close(); }}>Cancel</button></div>
    <div className="grid gap-3 sm:grid-cols-2">
      <label>Recipe title<input required maxLength={120} className={field} value={form.title} onChange={e => change('title', e.target.value)} /></label>
      <label>URL slug<input placeholder="Generated from title" maxLength={140} pattern="[a-z0-9]+(-[a-z0-9]+)*" className={field} value={form.slug} onChange={e => change('slug', e.target.value)} /></label>
      <label>Summary<textarea maxLength={600} className={field} value={form.summary} onChange={e => change('summary', e.target.value)} /></label>
      <label>Allergens, separated by commas<input className={field} value={allergens} onChange={e => setAllergens(e.target.value)} /></label>
    </div>
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      <Select label="Cuisine" options={options.cuisines} value={form.cuisine} change={v => change('cuisine', v)} />
      <Select label="Diet" options={options.diets} value={form.diet} change={v => change('diet', v)} />
      <Select label="Difficulty" options={options.difficulties} value={form.difficulty} change={v => change('difficulty', v)} />
      {input('servings', 'Servings', 1, 50)}{input('prepMinutes', 'Prep minutes', 0, 1440)}{input('cookMinutes', 'Cook minutes', 0, 1440)}
    </div>
    {photo}
    <label className="block text-sm">Recipe image (JPEG, PNG or WebP up to {options.maxMB} MB)
      <input type="file" accept="image/jpeg,image/png,image/webp" className={field}
        onChange={e => { setFile(e.target.files[0] ?? null); setRemove(false); }} /></label>
    {file && <button type="button" className={button} onClick={() => setFile(null)}>Discard selected image</button>}
    {!file && initial.imageKey?.startsWith('upload:') && <label className="block"><input type="checkbox" checked={remove}
      onChange={e => setRemove(e.target.checked)} /> Remove uploaded image</label>}
    <datalist id="ingredient-directory">{options.directory.map(item => <option key={item.name} value={item.name} />)}</datalist>
    {form.ingredients.map((item, i) => {
      const update = values => editRow('ingredients', i, { ...item, ...values });
      return <fieldset key={i} className="min-w-0 space-y-3 rounded-xl border border-border-primary p-3">
        <Controls name="Ingredient" index={i} rows={form.ingredients} update={v => change('ingredients', v)} />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <label className="min-w-0">Name<input className={field} required maxLength={80} list="ingredient-directory" value={item.name} onChange={e => {
            const name = e.target.value;
            const match = options.directory.find(row => row.name === name);
            update(match ? { name, category: match.category, unit: match.unit || item.unit } : { name });
          }} /></label>
          <label className="min-w-0">Quantity<input type="number" required min="0.000001" max="1000000" step="any" className={field} value={item.quantity} onChange={e => update({ quantity: e.target.value })} /></label>
          <Select label="Unit" options={options.units} value={item.unit} change={unit => update({ unit })} />
          <Select label="Category" options={options.categories} value={item.category} change={category => update({ category })} />
        </div>
        <label className="block">Notes<input className={field} maxLength={200} value={item.notes} onChange={e => update({ notes: e.target.value })} /></label>
        <label className="block"><input type="checkbox" checked={!!item.optional} onChange={e => update({ optional: e.target.checked })} /> Optional ingredient</label>
      </fieldset>;
    })}
    <button className={button} type="button" disabled={form.ingredients.length >= 50} onClick={() => change('ingredients', [...form.ingredients, ingredient()])}>Add ingredient</button>
    {form.steps.map((step, i) => <div key={i} className="space-y-2">
      <Controls name="Step" index={i} rows={form.steps} update={v => change('steps', v)} />
      <textarea className={field} required aria-label={'Instruction ' + (i + 1)} maxLength={1000} value={step} onChange={e => editRow('steps', i, e.target.value)} />
    </div>)}
    <div className={row}><button type="button" className={button} disabled={form.steps.length >= 50} onClick={() => change('steps', [...form.steps, ''])}>Add step</button>
      <button className={primary}>Preview recipe</button></div>
    {error && <p role="alert" className="text-red-300">{error}</p>}
  </form>;
}

export function AdminRecipes({ setAccess }) {
  const configRef = useRef(null);
  const [options, setOptions] = useState(null);
  const [query, setQuery] = useState({ status: 'published', page: 1 });
  const [data, setData] = useState(null);
  const [editor, setEditor] = useState(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const controller = new window.AbortController();
    const signal = controller.signal;
    setData(null);
    setError('');
    const timer = window.setTimeout(async () => {
      try {
        const [list, config] = await Promise.all([
          apiClient.get('/recipes', { params: { ...query, limit: 12 }, signal }),
          configRef.current ? null : apiClient.get('/recipes/editor-options', { signal }),
        ]);
        if (signal.aborted) return;
        if (config) configRef.current = config.data.data;
        setOptions(configRef.current);
        setData(list.data.data);
      } catch (err) {
        if (signal.aborted) return;
        if (err.status === 403) setAccess('denied');
        else setError('Could not load recipes.');
      }
    }, 200);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [query, setAccess]);

  function filter(key, value) {
    setNotice('');
    setQuery(old => ({ ...old, page: 1, [key]: value || undefined }));
  }
  async function open(id) {
    setBusy(true);
    setError('');
    try {
      const response = await apiClient.get('/recipes/' + id);
      setEditor(response.data.data.recipe);
    } catch { setError('Could not open the recipe.'); }
    finally { setBusy(false); }
  }
  if (editor) return <Editor initial={editor} options={options} setAccess={setAccess} close={status => {
    setEditor(null);
    if (status) {
      setQuery({ status, page: 1 });
      setNotice(status === 'draft' ? 'Draft saved.' : 'Recipe published.');
    }
  }} />;
  return <section className={panel}>
    <div className={row}><h2 className="mr-auto text-xl font-bold">Recipe catalog</h2>
      <button className={primary} disabled={!options || busy} onClick={() => setEditor(blank())}><Plus size={17} />New recipe</button></div>
    {options && <fieldset disabled={busy} className="grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <label className="min-w-0 text-sm">Search recipes<input type="search" className={field} maxLength={120} placeholder="Title or ingredient"
        value={query.search ?? ''} onChange={e => filter('search', e.target.value)} /></label>
      <Select label="Publication" options={['published', 'draft']} value={query.status} change={v => filter('status', v)} />
      <Select label="Cuisine" options={options.cuisines} any value={query.cuisine ?? ''} change={v => filter('cuisine', v)} />
      <Select label="Diet" options={options.diets} any value={query.diet ?? ''} change={v => filter('diet', v)} />
    </fieldset>}
    {notice && <p role="status" className="text-emerald-300">{notice}</p>}
    {error ? <LoadError message={error} retry={() => setQuery({ ...query })} />
      : !data ? <LoadingState label="Loading recipes..." /> : <>
        <p className="text-sm text-text-secondary">{data.pagination.total} recipes found</p>
        <div className="grid gap-3 xl:grid-cols-2">
          {data.recipes.map(recipe => <button key={recipe.id} disabled={busy} onClick={() => open(recipe.id)}
            aria-label={'Edit ' + recipe.title} className="flex min-w-0 items-center gap-3 rounded-xl border border-border-primary p-3 text-left hover:border-accent-primary">
            <span className="size-16 shrink-0 overflow-hidden rounded-lg"><RecipePhoto thumbnail recipe={recipe} /></span>
            <span className="min-w-0 flex-1 break-words"><strong>{recipe.title}</strong>
              <span className="block text-sm text-text-secondary">{recipe.cuisine} | {recipe.totalMinutes} min | {recipe.status}</span></span>
            <Pencil className="shrink-0 text-accent-primary" size={17} />
          </button>)}
        </div>
        <div className="flex justify-between">
          <button className={button} disabled={query.page === 1} onClick={() => filter('page', query.page - 1)}>Previous</button>
          <button className={button} disabled={query.page >= data.pagination.totalPages} onClick={() => filter('page', query.page + 1)}>Next</button>
        </div>
      </>}
  </section>;
}
