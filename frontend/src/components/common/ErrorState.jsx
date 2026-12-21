import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from '../ui/Button';

export function ErrorState({
  title = 'Unable to complete request',
  message = 'Please verify your connection and try again.',
  onRetry,
  retryLabel = 'Retry',
  className = '',
}) {
  return (
    <div
      className={`rounded-card border border-error/30 bg-surface-primary p-6 ${className}`}
      role="alert"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-error/10 text-error">
            <AlertCircle className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-text-primary">{title}</h3>
            <p className="mt-1 text-sm text-text-secondary">{message}</p>
          </div>
        </div>
        {onRetry && (
          <Button variant="secondary" icon={RefreshCw} onClick={onRetry} className="shrink-0">
            {retryLabel}
          </Button>
        )}
      </div>
    </div>
  );
}
