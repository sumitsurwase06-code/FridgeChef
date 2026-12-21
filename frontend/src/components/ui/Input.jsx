/**
 * Reusable dark-surface form input foundation for Phase 1+.
 */
export function Input({
  id,
  label,
  error,
  helperText,
  className = '',
  ...props
}) {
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
      <input
        id={id}
        className={`min-h-[44px] w-full rounded-xl border bg-surface-primary px-4 py-2.5 text-sm text-text-primary placeholder:text-text-secondary/60 transition-colors focus:border-accent-primary focus:outline-none ${
          error ? 'border-error' : 'border-border-primary'
        } ${className}`}
        {...props}
      />
      {error ? (
        <p className="text-xs text-error" role="alert">
          {error}
        </p>
      ) : helperText ? (
        <p className="text-xs text-text-secondary">{helperText}</p>
      ) : null}
    </div>
  );
}
