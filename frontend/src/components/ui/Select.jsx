/**
 * Reusable dark-surface select input.
 */
export function Select({ id, label, error, options = [], className = '', ...props }) {
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label
          htmlFor={id}
          className="text-xs font-medium uppercase tracking-wider text-text-secondary"
        >
          {label}
        </label>
      )}
      <select
        id={id}
        className={`min-h-[44px] w-full rounded-xl border bg-surface-primary px-4 py-2.5 text-sm text-text-primary transition-colors focus:border-accent-primary focus:outline-none ${
          error ? 'border-error' : 'border-border-primary'
        } ${className}`}
        {...props}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      {error && (
        <p className="text-xs text-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
