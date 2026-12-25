import { localDay } from '../nutrition/diary';

export function validDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && value >= '0001-01-01' && value <= '9999-12-26'
    && localDay(new Date(value + 'T12:00:00')) === value;
}

export function shift(date, days) {
  const next = new Date(date + 'T12:00:00');
  next.setDate(next.getDate() + days);
  return localDay(next);
}

export function monday(date) {
  return shift(date, -(new Date(date + 'T12:00:00').getDay() + 6) % 7);
}

export function formatDay(date, options) {
  return new Date(date + 'T12:00:00').toLocaleDateString(undefined, options);
}
