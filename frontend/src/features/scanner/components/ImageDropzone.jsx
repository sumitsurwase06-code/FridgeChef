import { useRef, useState } from 'react';
import { UploadCloud, AlertCircle } from 'lucide-react';
import { validateImageFile } from '../utils/scannerConstants';

export function ImageDropzone({ onFileSelected, disabled = false }) {
  const inputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const [validationError, setValidationError] = useState('');

  const handleFile = (file) => {
    setValidationError('');
    const error = validateImageFile(file);
    if (error) {
      setValidationError(error);
      return;
    }
    onFileSelected(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (disabled) return;
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      handleFile(file);
    }
  };

  const handleKeyDown = (e) => {
    if (disabled) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      inputRef.current?.click();
    }
  };

  return (
    <div className="space-y-3">
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-label="Upload ingredient photograph by clicking or dragging a file"
        aria-disabled={disabled}
        onClick={() => !disabled && inputRef.current?.click()}
        onKeyDown={handleKeyDown}
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed px-6 py-12 text-center transition-colors focus:outline-none focus:ring-2 focus:ring-accent-primary ${
          isDragging
            ? 'border-accent-primary bg-accent-primary/10'
            : 'border-border-primary bg-surface-primary hover:border-accent-primary/60'
        } ${disabled ? 'cursor-not-allowed opacity-50' : ''}`}
      >
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-elevated text-accent-primary">
          <UploadCloud className="h-7 w-7" aria-hidden="true" />
        </span>
        <p className="mt-4 font-display text-base font-bold text-text-primary">
          Drop your ingredient photo here, or{' '}
          <span className="text-accent-primary">browse files</span>
        </p>
        <p className="mt-1.5 text-xs text-text-secondary">
          Supports JPEG, PNG, or WebP up to 5 MB (1 photo per scan)
        </p>

        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          disabled={disabled}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFile(file);
            e.target.value = '';
          }}
        />
      </div>

      {validationError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-error/40 bg-error/10 px-4 py-3 text-xs text-text-primary"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-error" aria-hidden="true" />
          <span>{validationError}</span>
        </div>
      )}
    </div>
  );
}
