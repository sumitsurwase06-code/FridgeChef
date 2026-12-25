import { useId } from 'react';
/**
 * Reusable dark-surface select input.
 */
export function Select({ id: suppliedId, label, error, options = [], className = '', ...props }) {
  const generatedId = useId();
  const id = suppliedId || generatedId;
  const description = error;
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
      <select
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={description ? id + "-message" : undefined}
        className={`ui-field ${className}`}
        {...props}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      {error && (
        <p id={id + "-message"} className="text-xs text-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
