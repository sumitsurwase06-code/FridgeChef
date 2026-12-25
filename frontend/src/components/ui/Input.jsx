import { useId } from 'react';
/**
 * Reusable dark-surface form input foundation for Phase 1+.
 */
export function Input({
  id: suppliedId,
  label,
  error,
  helperText,
  className = '',
  ...props
}) {
  const generatedId = useId();
  const id = suppliedId || generatedId;
  const description = error || helperText;
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label
          htmlFor={id}
          className="ui-label"
        >
          {label}
        </label>
      )}
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={description ? id + "-message" : undefined}
        className={`ui-field ${className}`}
        {...props}
      />
      {error ? (
        <p id={id + "-message"} className="text-xs text-error" role="alert">
          {error}
        </p>
      ) : helperText ? (
        <p id={id + "-message"} className="text-xs text-text-secondary">{helperText}</p>
      ) : null}
    </div>
  );
}
