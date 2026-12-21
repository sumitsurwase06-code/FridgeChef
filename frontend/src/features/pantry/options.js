export {
  INGREDIENT_CATEGORY_OPTIONS as categories,
  INGREDIENT_UNIT_OPTIONS as units,
} from '../scanner/utils/scannerConstants';

export const locations = ['pantry', 'refrigerator', 'freezer', 'countertop', 'other']
  .map(value => ({ value, label: value[0].toUpperCase() + value.slice(1) }));

export const labelFor = (options, value) => options.find(o => o.value === value)?.label ?? value;

export function countdown(days) {
  if (days === 0) return 'Expires today';
  if (days === 1) return 'Expires tomorrow';
  if (days === -1) return 'Expired yesterday';
  return days < 0 ? 'Expired ' + -days + ' days ago' : 'Expires in ' + days + ' days';
}

export const wasteReasons = ['expired', 'spoiled', 'surplus', 'damaged', 'other']
  .map(value => ({ value, label: value[0].toUpperCase() + value.slice(1) }));

export const filters = [
  ['stock', 'Stock status', [
    ['', 'All stock'], ['in_stock', 'In stock'], ['low_stock', 'Low stock'], ['out_of_stock', 'Out of stock'],
  ]],
  ['expiry', 'Expiry status', [
    ['', 'All dates'], ['expired', 'Expired'], ['expiring_soon', 'Within 3 days'],
    ['fresh', 'Over 3 days'], ['unknown', 'No expiry date'],
  ]],
  ['sort', 'Sort inventory', [
    ['', 'Newest first'], ['oldest', 'Oldest first'], ['expiry', 'Earliest expiry'],
    ['name', 'Name A–Z'], ['storage', 'Storage location'],
    ['quantity_asc', 'Quantity: low first'], ['quantity_desc', 'Quantity: high first'],
  ]],
];
