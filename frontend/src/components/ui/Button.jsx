
const VARIANT_CLASSES = {
  primary: 'ui-primary',
  secondary: 'ui-secondary',
  ghost: 'ui-ghost',
  danger: 'ui-danger',
};

export function Button({
  children,
  variant = 'primary',
  icon: Icon,
  iconPosition = 'left',
  className = '',
  type = 'button',
  disabled = false,
  onClick,
  ...props
}) {
  const variantStyle = VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary;

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`ui-button px-6 ${variantStyle} ${className}`}
      {...props}
    >
      {Icon && iconPosition === 'left' && <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />}
      <span>{children}</span>
      {Icon && iconPosition === 'right' && <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />}
    </button>
  );
}
