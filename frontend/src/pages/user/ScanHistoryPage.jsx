import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Camera, ChevronLeft, ChevronRight } from 'lucide-react';
import { AppLayout } from '../../layouts/AppLayout';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { LoadingSkeleton } from '../../components/common/LoadingSkeleton';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorState } from '../../components/common/ErrorState';
import { Toast } from '../../components/ui/Toast';
import { ScanHistoryCard } from '../../features/scanner/components/ScanHistoryCard';
import { useScanStore } from '../../store/useScanStore';

const STATUS_FILTERS = [
  { value: '', label: 'All' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'review', label: 'Needs Review' },
  { value: 'failed', label: 'Failed' },
];

export function ScanHistoryPage() {
  const scans = useScanStore((s) => s.scans);
  const pagination = useScanStore((s) => s.pagination);
  const isLoading = useScanStore((s) => s.isLoading);
  const error = useScanStore((s) => s.error);
  const fetchScans = useScanStore((s) => s.fetchScans);
  const deleteScanById = useScanStore((s) => s.deleteScanById);

  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [scanToDelete, setScanToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [toast, setToast] = useState({ message: '', type: 'info' });

  useEffect(() => {
    fetchScans({ page, limit: 10, status: statusFilter || undefined }).catch(
      () => {}
    );
  }, [page, statusFilter, fetchScans]);

  const handleConfirmDelete = async () => {
    if (!scanToDelete || isDeleting) return;
    setIsDeleting(true);
    try {
      await deleteScanById(scanToDelete.id);
      if (scans.length === 1 && page > 1) setPage(page - 1);
      else if (pagination.totalPages > 1) {
        fetchScans({ page, limit: 10, status: statusFilter || undefined }).catch(() => {});
      }
      setToast({ message: 'Scan deleted.', type: 'success' });
      setScanToDelete(null);
    } catch (err) {
      setToast({
        message: err?.message || 'Unable to delete scan.',
        type: 'error',
      });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <AppLayout title="Scan History" activeItem="scans">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-2xl font-extrabold text-text-primary">
              Scan History<span className="text-accent-primary">.</span>
            </h2>
            <p className="mt-1 text-sm text-text-secondary">
              Review your past ingredient uploads, camera captures, and manual entries.
            </p>
          </div>

          <Link to="/app/scan">
            <Button variant="primary" icon={Camera}>
              New Scan
            </Button>
          </Link>
        </div>

        {/* Status Filters */}
        <div className="flex flex-wrap gap-2">
          {STATUS_FILTERS.map((filter) => {
            const active = statusFilter === filter.value;
            return (
              <button
                key={filter.label}
                type="button"
                onClick={() => {
                  setStatusFilter(filter.value);
                  setPage(1);
                }}
                aria-pressed={active}
                className={`min-h-[38px] rounded-full border px-4 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-accent-primary bg-accent-primary text-text-on-accent'
                    : 'border-border-primary bg-surface-primary text-text-secondary hover:text-text-primary'
                }`}
              >
                {filter.label}
              </button>
            );
          })}
        </div>

        {/* Content */}
        {isLoading ? (
          <div className="space-y-3">
            <LoadingSkeleton className="h-24 w-full rounded-2xl" />
            <LoadingSkeleton className="h-24 w-full rounded-2xl" />
            <LoadingSkeleton className="h-24 w-full rounded-2xl" />
          </div>
        ) : error ? (
          <ErrorState
            title="Unable to Load Scan History"
            message={error}
            onRetry={() =>
              fetchScans({ page, limit: 10, status: statusFilter || undefined }).catch(() => {})
            }
          />
        ) : scans.length === 0 ? (
          <EmptyState
            title="No Scans Found"
            description="Start by scanning a photograph of your ingredients or entering them manually."
            action={
              <Link to="/app/scan">
                <Button variant="primary" icon={Camera}>
                  Scan Ingredients
                </Button>
              </Link>
            }
          />
        ) : (
          <div className="space-y-3">
            {scans.map((scan) => (
              <ScanHistoryCard
                key={scan.id}
                scan={scan}
                onDelete={(s) => setScanToDelete(s)}
              />
            ))}

            {/* Pagination */}
            {pagination.totalPages > 1 && (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
                <span className="text-xs text-text-secondary">
                  Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
                </span>
                <div className="flex gap-2">
                  <Button
                    variant="secondary"
                    icon={ChevronLeft}
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="secondary"
                    icon={ChevronRight}
                    iconPosition="right"
                    disabled={page >= pagination.totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(scanToDelete)}
        title="Delete Scan Record"
        onClose={() => !isDeleting && setScanToDelete(null)}
      >
        <p className="text-sm text-text-secondary">
          Are you sure you want to delete this scan record? This action cannot be
          undone.
        </p>
        <div className="mt-6 flex justify-end gap-3">
          <Button
            variant="secondary"
            onClick={() => setScanToDelete(null)}
            disabled={isDeleting}
          >
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={handleConfirmDelete}
            disabled={isDeleting}
          >
            {isDeleting ? 'Deleting...' : 'Delete Scan'}
          </Button>
        </div>
      </Modal>

      <Toast
        message={toast.message}
        type={toast.type}
        onDismiss={() => setToast({ message: '', type: 'info' })}
      />
    </AppLayout>
  );
}
