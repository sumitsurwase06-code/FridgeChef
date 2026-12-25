const weekday = new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: 'UTC' });

// KitchenReport provides the exact dates and values as a screen reader list.
export default function WasteChart({ days }) {
  const peak = Math.max(1, ...days.map(day => day.count));
  return (
    <div className="mt-4 grid h-40 grid-cols-7 gap-1 text-center text-xs" aria-hidden="true">
      {days.map(({ date, count }) => (
        <div key={date} className="flex min-w-0 flex-col justify-end gap-1">
          <div className="flex h-32 flex-col items-center justify-end border-b border-border-primary">
            <span className="pb-1 tabular-nums">{count}</span>
            <div data-waste-bar={count} className="w-2/3 max-w-8 rounded-t-md bg-accent-primary"
              style={{ height: (count / peak * 80) + '%' }} />
          </div>
          <span className="text-text-secondary">{weekday.format(new Date(date))}</span>
        </div>
      ))}
    </div>
  );
}
