import { Loader2 } from 'lucide-react';

export function LoadingSpinner({ label = 'Loading...', size = 'md', className = '' }) {
  const sizeClass =
    size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-8 w-8' : 'h-5 w-5';

  return (
    <div
      className={`inline-flex items-center gap-2.5 text-sm text-text-secondary ${className}`}
      role="status"
      aria-live="polite"
    >
      <Loader2 className={`animate-spin text-accent-primary ${sizeClass}`} aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}
