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
      className={`ui-icon ${className}`}
      {...props}
    >
      <Icon className="h-5 w-5" aria-hidden="true" />
    </button>
  );
}
