import { useState } from 'react';
import { Plus, X } from 'lucide-react';

/**
 * Reusable searchable / manually-addable chip selector for allergies and excluded ingredients.
 */
export function ChipSelector({
  id,
  label,
  placeholder = 'Type an item and press Enter',
  suggestions = [],
  selected = [],
  onChange,
  variant = 'default',
}) {
  const [inputValue, setInputValue] = useState('');

  const addItem = (rawValue) => {
    const trimmed = rawValue.trim();
    if (!trimmed) return;
    const exists = selected.some(
      (item) => item.toLowerCase() === trimmed.toLowerCase()
    );
    if (!exists && selected.length < 30) {
      onChange([...selected, trimmed]);
    }
    setInputValue('');
  };

  const removeItem = (target) => {
    onChange(selected.filter((item) => item !== target));
  };

  const toggleSuggestion = (item) => {
    const exists = selected.some(
      (s) => s.toLowerCase() === item.toLowerCase()
    );
    if (exists) {
      onChange(selected.filter((s) => s.toLowerCase() !== item.toLowerCase()));
    } else if (selected.length < 30) {
      onChange([...selected, item]);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addItem(inputValue);
    }
  };

  const chipActiveClass =
    variant === 'danger'
      ? 'border-error/60 bg-error/15 text-text-primary'
      : 'border-accent-primary/60 bg-accent-primary/15 text-accent-primary';

  return (
    <div className="space-y-3">
      {label && (
        <label
          htmlFor={id}
          className="block text-xs font-medium uppercase tracking-wider text-text-secondary"
        >
          {label}
        </label>
      )}

      <div className="flex gap-2">
        <input
          id={id}
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          maxLength={60}
          className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-border-primary bg-surface-primary px-4 py-2.5 text-sm text-text-primary placeholder:text-text-secondary focus:border-accent-primary focus:outline-none"
        />
        <button
          type="button"
          onClick={() => addItem(inputValue)}
          disabled={!inputValue.trim()}
          aria-label={`Add ${label || 'item'}`}
          className="inline-flex min-h-[44px] min-w-11 shrink-0 justify-center max-sm:px-2 items-center gap-1.5 rounded-xl border border-border-primary bg-surface-elevated px-4 text-sm font-semibold text-text-primary transition-colors hover:border-accent-primary/60 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Plus className="h-4 w-4 text-accent-primary" aria-hidden="true" />
          <span className="max-sm:sr-only">Add</span>
        </button>
      </div>

      {selected.length > 0 && (
        <div role="group" className="flex flex-wrap gap-2" aria-label={`Selected ${label || 'items'}`}>
          {selected.map((item) => (
            <span
              key={item}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${chipActiveClass}`}
            >
              <span>{item}</span>
              <button
                type="button"
                onClick={() => removeItem(item)}
                aria-label={`Remove ${item}`}
                className="rounded-full p-0.5 transition-colors hover:bg-bg-primary/40"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      )}

      {suggestions.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-1">
          {suggestions.map((item) => {
            const isSelected = selected.some(
              (s) => s.toLowerCase() === item.toLowerCase()
            );
            return (
              <button
                key={item}
                type="button"
                onClick={() => toggleSuggestion(item)}
                aria-pressed={isSelected}
                className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                  isSelected
                    ? 'border-accent-primary bg-accent-primary text-text-on-accent'
                    : 'border-border-primary bg-surface-primary text-text-secondary hover:border-accent-primary/50 hover:text-text-primary'
                }`}
              >
                {item}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
