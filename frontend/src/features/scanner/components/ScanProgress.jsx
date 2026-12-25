import { X } from 'lucide-react';
import { Button } from '../../../components/ui/Button';

export function ScanProgress({ previewUrl, onCancel }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="overflow-hidden rounded-3xl border border-accent-primary/40 bg-surface-primary"
    >
      <div className="relative aspect-video w-full overflow-hidden bg-bg-primary">
        {previewUrl && (
          <img
            src={previewUrl}
            alt="Ingredient photograph being analyzed"
            className="h-full w-full object-contain opacity-65"
          />
        )}

        {/* Corner scan indicators */}
        <span className="pointer-events-none absolute left-4 top-4 h-6 w-6 rounded-tl-lg border-l-2 border-t-2 border-accent-primary" />
        <span className="pointer-events-none absolute right-4 top-4 h-6 w-6 rounded-tr-lg border-r-2 border-t-2 border-accent-primary" />
        <span className="pointer-events-none absolute bottom-4 left-4 h-6 w-6 rounded-bl-lg border-b-2 border-l-2 border-accent-primary" />
        <span className="pointer-events-none absolute bottom-4 right-4 h-6 w-6 rounded-br-lg border-b-2 border-r-2 border-accent-primary" />

        {/* Subtle yellow scanning line */}
        <div className="scan-beam pointer-events-none absolute inset-x-0 inset-y-[8%]" aria-hidden="true" />
      </div>

      {/* Indeterminate progress bar */}
      <div className="h-1 w-full overflow-hidden bg-bg-primary">
        <div
          className="scan-meter h-full w-1/3 bg-accent-primary"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
        <div>
          <p className="font-display text-sm font-bold text-text-primary">
            Analyzing your ingredients...
          </p>
          <p className="text-xs text-text-secondary">
            Waiting for structured AI recognition results.
          </p>
        </div>

        {onCancel && (
          <Button variant="secondary" icon={X} onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </div>
  );
}
