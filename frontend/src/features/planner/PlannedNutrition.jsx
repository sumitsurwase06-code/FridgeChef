import { metrics } from '../nutrition/diary';

const round = value => Number(value.toFixed(3));

export function PlannedNutrition({ entries, targets, compact = false, date }) {
  if (!entries.length) return null;
  const totals = metrics.map(([key, label, unit]) => {
    const values = entries.map(row => row.recipe?.perServing?.[key]);
    const amount = values.some(value => value == null) ? null : round(values.reduce((sum, value) => sum + value, 0));
    const target = targets?.[key];
    const remaining = target == null || amount == null ? null : round(target - amount);
    return { key, label, unit, amount, target, remaining };
  });
  const energy = totals[0];
  const sodium = totals.find(row => row.key === 'sodiumMg');
  return <details open={!compact} className="min-w-0 rounded-xl border border-border-primary p-3 text-sm">
    <summary className="cursor-pointer font-semibold">
      {date ? date + ' · ' : ''}Planned nutrition · {energy.amount == null ? 'Energy unknown' : energy.amount + ' kcal'}
      {sodium.remaining < 0 && <span className="ml-2 text-amber-300">Above sodium limit</span>}
    </summary>
    <p className="my-2 text-xs text-text-secondary">Estimated for one serving of each dish, including optional ingredients. Batch size affects pantry use. These meals are separate from your diary.</p>
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {totals.map(({ key, label, unit, amount, target, remaining }) => <div key={key} className="rounded-lg bg-bg-primary p-2">
        <p className="text-xs text-text-secondary">{label}</p>
        <p className="break-words font-semibold">{amount == null ? 'Unknown' : amount + ' ' + unit}</p>
        {target != null && <p className="text-xs text-text-secondary">{key === 'sodiumMg' ? 'Limit' : 'Goal'} {target} {unit}</p>}
        {remaining != null && <p className={remaining < 0 ? 'text-xs text-amber-300' : 'text-xs text-accent-primary'}>
          {remaining === 0 ? (key === 'sodiumMg' ? 'At limit' : 'Goal reached') :
            Math.abs(remaining) + ' ' + unit + (remaining < 0 ? ' over' : ' left')}
        </p>}
      </div>)}
    </div>
    {totals.some(row => row.amount == null) && <p className="mt-2 text-xs text-text-secondary">Unknown means at least one dish lacks that nutrient value.</p>}
  </details>;
}
