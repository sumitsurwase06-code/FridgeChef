import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

const TOAST_STYLES = {
  success: { icon: CheckCircle2, border: 'border-success/40 text-success' },
  error: { icon: AlertCircle, border: 'border-error/40 text-error' },
  info: { icon: Info, border: 'border-accent-primary/40 text-accent-primary' },
};

export function Toast({ message, type = 'info', onDismiss }) {
  if (!message) return null;
  const style = TOAST_STYLES[type] || TOAST_STYLES.info;
  const Icon = style.icon;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-5 right-5 z-50 flex max-w-sm items-center gap-3 rounded-2xl border bg-surface-elevated px-4 py-3 text-sm text-text-primary shadow-xl ${style.border}`}
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="flex-1 text-text-primary">{message}</span>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-secondary hover:text-text-primary"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
