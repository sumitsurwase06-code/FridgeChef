import { Plus } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { createEmptyIngredientRow } from '../utils/scannerConstants';
import { IngredientRow } from './IngredientRow';

export function IngredientEditor({
  items = [],
  onChange,
  showCertainty = false,
  disabled = false,
  addLabel = 'Add Ingredient',
}) {
  const handleRowChange = (index, updatedItem) => {
    const next = items.map((item, idx) => (idx === index ? updatedItem : item));
    onChange(next);
  };

  const handleRemove = (index) => {
    onChange(items.filter((_, idx) => idx !== index));
  };

  const handleAdd = () => {
    if (items.length >= 50) return;
    onChange([...items, createEmptyIngredientRow()]);
  };

  return (
    <div className="space-y-3">
      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border-primary bg-surface-primary p-6 text-center text-sm text-text-secondary">
          No ingredients listed yet. Click &ldquo;{addLabel}&rdquo; to add one.
        </div>
      ) : (
        items.map((item, index) => (
          <IngredientRow
            key={item.itemId || index}
            item={item}
            index={index}
            showCertainty={showCertainty}
            disabled={disabled}
            onChange={handleRowChange}
            onRemove={handleRemove}
          />
        ))
      )}

      {!disabled && (
        <div className="pt-1">
          <Button
            variant="secondary"
            icon={Plus}
            onClick={handleAdd}
            disabled={items.length >= 50}
          >
            {addLabel}
          </Button>
        </div>
      )}
    </div>
  );
}
