const STATUS_STYLES = {
  operational: {
    container: 'border-success/30 bg-success/10 text-success',
    dot: 'bg-success',
  },
  warning: {
    container: 'border-warning/30 bg-warning/10 text-warning',
    dot: 'bg-warning',
  },
  error: {
    container: 'border-error/30 bg-error/10 text-error',
    dot: 'bg-error',
  },
  loading: {
    container: 'border-accent-primary/30 bg-accent-primary/10 text-accent-primary',
    dot: 'bg-accent-primary animate-pulse',
  },
  neutral: {
    container: 'border-border-primary bg-surface-elevated text-text-secondary',
    dot: 'bg-text-secondary',
  },
};

export function StatusBadge({ status = 'neutral', label, className = '' }) {
  const style = STATUS_STYLES[status] || STATUS_STYLES.neutral;

  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium tracking-wide ${style.container} ${className}`}
    >
      <span className={`h-2 w-2 rounded-full ${style.dot}`} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
