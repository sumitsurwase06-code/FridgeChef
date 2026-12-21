import { CheckCircle2, AlertCircle } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { IngredientEditor } from './IngredientEditor';

export function IngredientReviewTable({
  items,
  onChange,
  onConfirm,
  isConfirming = false,
  isConfirmed = false,
  showCertainty = true,
  error = '',
}) {
  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-lg font-bold text-text-primary">
            {isConfirmed ? 'Confirmed Ingredients' : 'Review Detected Ingredients'}
          </h2>
          <p className="mt-1 text-xs text-text-secondary">
            {isConfirmed
              ? 'Saved to this scan. Manage pantry imports below.'
              : 'AI-estimated quantities are not verified measurements. Edit names, categories, or quantities before confirming.'}
          </p>
        </div>

        {!isConfirmed && (
          <Button
            variant="primary"
            icon={CheckCircle2}
            onClick={onConfirm}
            disabled={isConfirming || items.length === 0}
          >
            {isConfirming ? 'Confirming...' : 'Confirm Ingredients'}
          </Button>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-error/40 bg-error/10 px-4 py-3 text-xs text-text-primary"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-error" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <IngredientEditor
        items={items}
        onChange={onChange}
        showCertainty={showCertainty && !isConfirmed}
        disabled={isConfirmed || isConfirming}
      />
    </div>
  );
}
