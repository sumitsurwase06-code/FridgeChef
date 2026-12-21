import { AlertTriangle, Trash2 } from 'lucide-react';
import {
  INGREDIENT_CATEGORY_OPTIONS,
  INGREDIENT_UNIT_OPTIONS,
} from '../utils/scannerConstants';

export function IngredientRow({
  item,
  index,
  showCertainty = false,
  disabled = false,
  onChange,
  onRemove,
}) {
  const isUncertain = showCertainty && item.certainty === 'uncertain';

  return (
    <div
      className={`rounded-2xl border p-4 transition-colors ${
        isUncertain
          ? 'border-amber-500/40 bg-amber-500/5'
          : 'border-border-primary bg-surface-primary'
      }`}
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end">
        <div className="sm:col-span-4">
          <label
            htmlFor={`ing-name-${index}`}
            className="block text-[11px] font-medium uppercase tracking-wider text-text-secondary"
          >
            Ingredient Name
          </label>
          <input
            id={`ing-name-${index}`}
            type="text"
            value={item.name}
            onChange={(e) => onChange(index, { ...item, name: e.target.value })}
            placeholder="e.g., Tomato"
            maxLength={80}
            disabled={disabled}
            className="mt-1 min-h-[42px] w-full rounded-xl border border-border-primary bg-bg-secondary px-3 py-2 text-sm text-text-primary placeholder:text-text-secondary/50 focus:border-accent-primary focus:outline-none disabled:opacity-60"
          />
        </div>

        <div className="sm:col-span-3">
          <label
            htmlFor={`ing-cat-${index}`}
            className="block text-[11px] font-medium uppercase tracking-wider text-text-secondary"
          >
            Category
          </label>
          <select
            id={`ing-cat-${index}`}
            value={item.category}
            onChange={(e) => onChange(index, { ...item, category: e.target.value })}
            disabled={disabled}
            className="mt-1 min-h-[42px] w-full rounded-xl border border-border-primary bg-bg-secondary px-3 py-2 text-sm text-text-primary focus:border-accent-primary focus:outline-none disabled:opacity-60"
          >
            {INGREDIENT_CATEGORY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-2">
          <label
            htmlFor={`ing-qty-${index}`}
            className="block text-[11px] font-medium uppercase tracking-wider text-text-secondary"
          >
            Quantity
          </label>
          <input
            id={`ing-qty-${index}`}
            type="number"
            min="0.1"
            step="any"
            value={item.quantity ?? ''}
            onChange={(e) =>
              onChange(index, {
                ...item,
                quantity: e.target.value === '' ? '' : e.target.value,
              })
            }
            placeholder="Optional"
            disabled={disabled}
            className="mt-1 min-h-[42px] w-full rounded-xl border border-border-primary bg-bg-secondary px-3 py-2 text-sm text-text-primary placeholder:text-text-secondary/50 focus:border-accent-primary focus:outline-none disabled:opacity-60"
          />
        </div>

        <div className="sm:col-span-2">
          <label
            htmlFor={`ing-unit-${index}`}
            className="block text-[11px] font-medium uppercase tracking-wider text-text-secondary"
          >
            Unit
          </label>
          <select
            id={`ing-unit-${index}`}
            value={item.unit ?? ''}
            onChange={(e) => onChange(index, { ...item, unit: e.target.value })}
            disabled={disabled}
            className="mt-1 min-h-[42px] w-full rounded-xl border border-border-primary bg-bg-secondary px-3 py-2 text-sm text-text-primary focus:border-accent-primary focus:outline-none disabled:opacity-60"
          >
            {INGREDIENT_UNIT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center justify-end sm:col-span-1">
          <button
            type="button"
            onClick={() => onRemove(index)}
            disabled={disabled}
            aria-label={`Remove ${item.name || `ingredient ${index + 1}`}`}
            className="inline-flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-border-primary bg-bg-secondary text-text-secondary transition-colors hover:border-error/60 hover:text-error disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {showCertainty && item.certainty && (
        <div className="mt-2.5 flex items-center gap-2 text-xs">
          {isUncertain ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-0.5 font-medium text-amber-300">
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              Uncertain detection — please verify
            </span>
          ) : (
            <span className="inline-flex items-center rounded-full border border-border-primary bg-bg-secondary px-2.5 py-0.5 font-medium text-text-secondary">
              Likely visual match
            </span>
          )}
        </div>
      )}
    </div>
  );
}
