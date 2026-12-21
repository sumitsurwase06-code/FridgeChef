/**
 * Reusable accessible 44px icon button.
 */
export function IconButton({
  icon: Icon,
  label,
  className = '',
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      aria-label={label}
      className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-border-primary bg-surface-primary text-text-primary transition-colors hover:border-accent-primary/60 hover:bg-surface-elevated ${className}`}
      {...props}
    >
      <Icon className="h-5 w-5" aria-hidden="true" />
    </button>
  );
}
