import { RefreshCw, Trash2 } from 'lucide-react';
import { Button } from '../../../components/ui/Button';

export function ImagePreview({
  previewUrl,
  fileName,
  fileSizeBytes,
  onReplace,
  onRemove,
  disabled = false,
}) {
  if (!previewUrl) return null;

  const sizeKb = fileSizeBytes ? Math.max(1, Math.round(fileSizeBytes / 1024)) : null;

  return (
    <div className="overflow-hidden rounded-3xl border border-border-primary bg-surface-primary">
      <div className="relative aspect-video w-full overflow-hidden bg-bg-primary">
        <img
          src={previewUrl}
          alt={fileName || 'Selected ingredient photograph'}
          className="h-full w-full object-contain"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-primary px-5 py-4">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-text-primary">
            {fileName || 'Captured Photograph'}
          </p>
          {sizeKb !== null && (
            <p className="text-xs text-text-secondary">{sizeKb} KB ready for scan</p>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          {onReplace && (
            <Button
              variant="secondary"
              icon={RefreshCw}
              onClick={onReplace}
              disabled={disabled}
            >
              Replace
            </Button>
          )}
          {onRemove && (
            <Button
              variant="ghost"
              icon={Trash2}
              onClick={onRemove}
              disabled={disabled}
            >
              Remove
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
