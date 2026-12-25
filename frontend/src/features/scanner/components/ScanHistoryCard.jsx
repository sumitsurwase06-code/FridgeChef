import { Link } from 'react-router-dom';
import { Camera, Upload, PenLine, Eye, Trash2 } from 'lucide-react';

const SOURCE_META = {
  upload: { label: 'Image Upload', icon: Upload },
  camera: { label: 'Camera Capture', icon: Camera },
  manual: { label: 'Manual Entry', icon: PenLine },
};

const STATUS_BADGE = {
  confirmed: 'border-success/40 bg-success/10 text-success',
  review: 'border-accent-primary/40 bg-accent-primary/10 text-accent-primary',
  processing: 'border-border-primary bg-surface-elevated text-text-secondary',
  failed: 'border-error/40 bg-error/10 text-error',
};

export function ScanHistoryCard({ scan, onDelete }) {
  const sourceInfo = SOURCE_META[scan.source] || SOURCE_META.upload;
  const imported = scan.importedCount ?? scan.importedIndexes?.length ?? 0;
  const SourceIcon = sourceInfo.icon;
  const statusClass = STATUS_BADGE[scan.status] || STATUS_BADGE.processing;

  return (
    <article className="flex flex-col justify-between gap-4 rounded-2xl border border-border-primary bg-surface-primary p-5 sm:flex-row sm:items-center">
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-text-primary">
            <SourceIcon className="h-4 w-4 text-accent-primary" aria-hidden="true" />
            {sourceInfo.label}
          </span>
          <span
            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${statusClass}`}
          >
            {scan.status}
          </span>
        </div>

        <p className="text-xs text-text-secondary">
          {scan.createdAt ? new Date(scan.createdAt).toLocaleString() : 'Recent scan'}
        </p>

        <div className="flex flex-wrap gap-4 text-xs text-text-secondary">
          <span>
            Detected:{' '}
            <strong className="text-text-primary">
              {scan.detectedCount ?? scan.detectedIngredients?.length ?? 0}
            </strong>
          </span>
          <span>
            Confirmed:{' '}
            <strong className="text-text-primary">
              {scan.confirmedCount ?? scan.confirmedIngredients?.length ?? 0}
            </strong>
          </span>
            {imported > 0 && (
              <span className="text-success">{imported} added to pantry</span>
            )}
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        <Link
          to={`/app/scans/${scan.id}`}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-border-primary bg-bg-secondary px-4 text-xs font-semibold text-text-primary transition-colors hover:border-accent-primary/60"
        >
          <Eye className="h-3.5 w-3.5 text-accent-primary" aria-hidden="true" />
          <span>View Details</span>
        </Link>

        {onDelete && (
          <button
            type="button"
            onClick={() => onDelete(scan)}
            aria-label={`Delete scan from ${scan.createdAt || scan.id}`}
            className="inline-flex h-[40px] w-[40px] items-center justify-center rounded-full border border-border-primary bg-bg-secondary text-text-secondary transition-colors hover:border-error/60 hover:text-error"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </article>
  );
}
