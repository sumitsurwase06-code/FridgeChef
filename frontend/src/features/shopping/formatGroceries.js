import { categories, labelFor } from '../pantry/options';

function csvCell(value) {
  const text = String(value);
  // Quoting alone does not stop spreadsheet apps from evaluating formulas.
  const safe = /^[\s\u200b]*[=+@\-＝＋＠－]|^[\t\r\n]/u.test(text) ? "'" + text : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}

export function shoppingCsv(items, notes) {
  const rows = [
    ['Item', 'Quantity', 'Unit', 'Category', 'Purchased', ...(notes ? ['Notes'] : [])],
    ...items.map(row => [row.name, row.quantity, row.unit, labelFor(categories, row.category) || 'Other',
      row.purchased ? 'Yes' : 'No', ...(notes ? [row.notes || ''] : [])]),
  ];
  return rows.map(row => row.map(csvCell).join(',')).join('\r\n');
}

export function shoppingText(name, items, notes) {
  const groups = new Map();
  for (const row of items) {
    const category = labelFor(categories, row.category) || 'Other';
    if (!groups.has(category)) groups.set(category, []);
    const line = (row.purchased ? '[x] ' : '[ ] ') + row.name + ' — ' + row.quantity + ' ' + row.unit;
    groups.get(category).push(line + (notes && row.notes ? ' · ' + row.notes : ''));
  }
  return [name, ...Array.from(groups, ([label, lines]) => [label, ...lines].join('\n'))].join('\n\n');
}
