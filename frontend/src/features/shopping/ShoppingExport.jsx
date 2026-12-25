import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Copy, Download, Printer, Share2 } from 'lucide-react';
import { shoppingCsv, shoppingText } from './formatGroceries';

const action = 'inline-flex items-center justify-center gap-2 rounded-xl border border-border-primary px-3 py-3 text-sm font-semibold hover:border-accent-primary disabled:opacity-40';

export function ShoppingExport({ list, visible }) {
  const [open, setOpen] = useState(false);
  const [scope, setScope] = useState('filtered');
  const [notes, setNotes] = useState(false);
  const [message, setMessage] = useState('');
  const preview = useRef(null);
  const remaining = list.items.filter(row => !row.purchased);
  const items = scope === 'all' ? list.items : scope === 'remaining' ? remaining : visible;
  const text = open ? shoppingText(list.name, items, notes) : '';

  function download() {
    const blob = new window.Blob(['\uFEFF', shoppingCsv(items, notes)], { type: 'text/csv;charset=utf-8' });
    const url = window.URL.createObjectURL(blob);
    const link = window.document.createElement('a');
    link.href = url;
    link.download = 'FridgeChef-shopping-list.csv';
    link.click();
    window.setTimeout(() => window.URL.revokeObjectURL(url), 30000);
  }

  async function copy() {
    try {
      await window.navigator.clipboard.writeText(text);
      setMessage('Shopping list copied.');
    } catch {
      preview.current?.select();
      setMessage('Select and copy the preview manually.');
    }
  }

  async function share() {
    setMessage('');
    if (!window.navigator.share) return copy();
    try {
      await window.navigator.share({ title: list.name, text });
    } catch (error) {
      if (error.name !== 'AbortError') setMessage('Sharing unavailable. Use Copy text instead.');
    }
  }

  return <div className="space-y-3 text-sm">
    <button className="inline-flex items-center gap-2 font-semibold text-accent-primary" aria-expanded={open}
      onClick={() => { setOpen(!open); setMessage(''); setNotes(false); setScope('filtered'); }}><Share2 size={16} />Export, print or share</button>
    {open && <div className="space-y-3 rounded-2xl bg-bg-primary p-4">
      <label className="block">Include groceries
        <select value={scope} onChange={event => { setScope(event.target.value); setMessage(''); }}
          className="mt-1 block w-full rounded-xl border border-border-primary bg-bg-secondary p-3">
          <option value="filtered">Current results ({visible.length})</option>
          <option value="remaining">All still to buy ({remaining.length})</option>
          <option value="all">Entire list ({list.total})</option>
        </select>
      </label>
      <label className="flex items-center gap-2"><input type="checkbox" checked={notes}
        onChange={event => { setNotes(event.target.checked); setMessage(''); }} />Include item notes</label>
      {items.length ? <>
        <textarea ref={preview} aria-label="Shopping list preview" readOnly value={text} rows={6}
          className="block w-full rounded-xl border border-border-primary bg-bg-secondary p-3" />
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <button className={action} onClick={download}><Download size={16} />Download CSV</button>
          <button className={action} onClick={() => window.print()}><Printer size={16} />Print</button>
          <button className={action} onClick={copy}><Copy size={16} />Copy text</button>
          <button className={action} onClick={share}><Share2 size={16} />Share</button>
        </div>
        {!window.navigator.share && <p className="text-text-secondary">Share copies the preview on this browser.</p>}
        {message && <p role="status">{message}</p>}
        {createPortal(<pre className="shopping-print" aria-hidden="true">{text}</pre>, window.document.body)}
      </> : <p>No items in this selection.</p>}
    </div>}
  </div>;
}
