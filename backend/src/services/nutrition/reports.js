import { intakeTrends } from './intake.js';
import { nutrients } from './calculator.js';

export function reportRange(date, period) {
  const end = new Date(date);
  if (period === 'week') {
    end.setUTCDate(end.getUTCDate() + (7 - end.getUTCDay()) % 7);
  } else {
    end.setUTCMonth(end.getUTCMonth() + 1, 0);
  }
  const days = period === 'week' ? 7 : end.getUTCDate();
  return { end: end.toISOString().slice(0, 10), days };
}

export async function nutritionReport(userId, date, period) {
  const { end, days } = reportRange(date, period);
  const { series, targets } = await intakeTrends(userId, end, days);
  const logged = series.filter(row => row.totals);
  const summary = {};
  for (const key of nutrients) {
    const values = logged.map(row => row.totals[key]).filter(value => value != null);
    const target = targets?.[key] ?? null;
    const total = values.reduce((sum, value) => sum + value, 0);
    summary[key] = {
      known: values.length,
      total: values.length ? Number(total.toFixed(3)) : null,
      average: values.length ? Number((total / values.length).toFixed(3)) : null,
      target,
      met: target == null || !values.length ? null :
        values.filter(value => key === 'sodiumMg' ? value <= target : value >= target).length,
    };
  }
  return { period, start: series[0].date, end, loggedDays: logged.length, summary, series };
}
