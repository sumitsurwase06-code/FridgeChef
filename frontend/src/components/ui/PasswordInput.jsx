import { useId, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

/**
 * Accessible password input with Show/Hide toggle and 44px touch target.
 */
export function PasswordInput({
  id: suppliedId,
  label,
  error,
  helperText,
  className = '',
  ...props
}) {
  const [visible, setVisible] = useState(false);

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
      <div className="relative">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          aria-invalid={error ? true : undefined}
          aria-describedby={description ? id + "-message" : undefined}
          className={`ui-field pr-12 ${className}`}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-text-secondary transition-colors hover:text-text-primary"
        >
          {visible ? (
            <EyeOff className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Eye className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>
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
