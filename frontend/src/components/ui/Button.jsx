import { motion, useReducedMotion } from 'framer-motion';

const VARIANT_CLASSES = {
  primary:
    'bg-accent-primary text-text-on-accent hover:bg-accent-hover shadow-[0_8px_24px_rgba(255,214,0,0.18)]',
  secondary:
    'bg-surface-primary text-text-primary border border-border-primary hover:border-accent-primary/60 hover:bg-surface-elevated',
  ghost:
    'bg-transparent text-text-secondary hover:text-text-primary hover:bg-surface-primary/60',
};

/**
 * Reusable pill-shaped button supporting primary, secondary, and ghost variants.
 */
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
  const prefersReducedMotion = useReducedMotion();
  const variantStyle = VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary;

  return (
    <motion.button
      type={type}
      disabled={disabled}
      onClick={onClick}
      whileHover={prefersReducedMotion || disabled ? undefined : { y: -1 }}
      whileTap={prefersReducedMotion || disabled ? undefined : { scale: 0.98 }}
      transition={{ duration: 0.15 }}
      className={`inline-flex items-center justify-center gap-2.5 rounded-full px-6 py-3 min-h-[44px] font-display text-sm sm:text-[15px] font-semibold tracking-tight transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed ${variantStyle} ${className}`}
      {...props}
    >
      {Icon && iconPosition === 'left' && <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />}
      <span>{children}</span>
      {Icon && iconPosition === 'right' && <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />}
    </motion.button>
  );
}
