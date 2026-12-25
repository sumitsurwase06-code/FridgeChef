import { useState } from 'react';
import { CheckCircle, ChevronDown, Layers, List } from 'lucide-react';
import { categories } from '../pantry/options';

const preference = 'fridgechef.shopping.view';
const card = 'overflow-hidden ui-card';
const known = new Set(categories.map(option => option.value));

function category(row) {
  return known.has(row.category) ? row.category : 'other';
}

function initialView() {
  try {
    return window.localStorage.getItem(preference) !== 'flat';
  } catch {
    return true;
  }
}

export function ShoppingGroups({ items, visible, children }) {
  const [grouped, setGrouped] = useState(initialView);
  const [closed, setClosed] = useState([]);
  const groups = categories.map(({ value, label }) => {
    const rows = visible.filter(row => category(row) === value);
    const all = items.filter(row => category(row) === value);
    return { value, label, rows, total: all.length, bought: all.filter(row => row.purchased).length };
  }).filter(group => group.rows.length);

  function changeView(next) {
    setGrouped(next);
    setClosed([]);
    try {
      window.localStorage.setItem(preference, next ? 'grouped' : 'flat');
    } catch {
      // The view still works when browser storage is disabled.
    }
  }
  const button = 'inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold aria-pressed:bg-accent-primary aria-pressed:text-black';
  const rows = entries => <ul className="divide-y divide-border-primary">{entries.map(children)}</ul>;
  return <div className="space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div role="group" aria-label="Shopping view" className="flex rounded-xl border border-border-primary bg-bg-secondary p-1">
        <button className={button} aria-pressed={grouped} onClick={() => changeView(true)}><Layers size={16} />By category</button>
        <button className={button} aria-pressed={!grouped} onClick={() => changeView(false)}><List size={16} />List order</button>
      </div>
      {grouped && groups.length > 1 && <button className="py-2 text-sm font-semibold text-accent-primary"
        onClick={() => setClosed(closed.length ? [] : groups.map(group => group.value))}>
        {closed.length ? 'Expand all' : 'Collapse all'}
      </button>}
    </div>
    {!grouped ? <div className={card}>{rows(visible)}</div> : groups.map(({ value, label, rows: entries, total, bought }) => {
      const expanded = !closed.includes(value);
      const done = bought === total;
      return <section key={value} className={card}>
        <h3>
          <button className="flex w-full flex-wrap items-center gap-2 px-4 py-3 text-left hover:bg-white/5"
            aria-expanded={expanded} aria-controls={'shopping-' + value}
            onClick={() => setClosed(prev => expanded ? [...prev, value] : prev.filter(key => key !== value))}>
            <span className="font-semibold">{label}</span>
            {entries.length !== total && <span className="text-xs text-text-secondary">{entries.length} shown</span>}
            <span className={'ml-auto flex items-center gap-1 text-sm ' + (done ? 'text-emerald-300' : 'text-text-secondary')}>
              {done && <CheckCircle size={15} />} {bought}/{total} bought
            </span>
            <ChevronDown size={16} className={expanded ? '' : '-rotate-90'} />
          </button>
        </h3>
        <div className="h-1 bg-border-primary" aria-hidden="true">
          <div className={'h-full transition-all ' + (done ? 'bg-emerald-400' : 'bg-accent-primary')}
            style={{ width: (100 * bought / total) + '%' }} />
        </div>
        <div id={'shopping-' + value} hidden={!expanded}>{rows(entries)}</div>
      </section>;
    })}
  </div>;
}
