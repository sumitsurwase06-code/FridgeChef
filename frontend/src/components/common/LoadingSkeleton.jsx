export function LoadingSkeleton({ className = 'h-6 w-full' }) {
  return (
    <div
      className={`animate-pulse rounded-xl bg-surface-elevated ${className}`}
      aria-hidden="true"
    />
  );
}
