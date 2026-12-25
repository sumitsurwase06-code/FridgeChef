export function LoadingSkeleton({ className = 'h-6 w-full' }) {
  return (
    <div
      className={`motion-safe:animate-pulse rounded-xl bg-surface-elevated ${className}`}
      aria-hidden="true"
    />
  );
}
