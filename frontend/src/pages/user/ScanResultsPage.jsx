import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, AlertTriangle } from 'lucide-react';
import { ScanImport } from '../../features/pantry/ScanImport';
import { AppLayout } from '../../layouts/AppLayout';
import { Button } from '../../components/ui/Button';
import { LoadingSkeleton } from '../../components/common/LoadingSkeleton';
import { ErrorState } from '../../components/common/ErrorState';
import { Toast } from '../../components/ui/Toast';
import { IngredientReviewTable } from '../../features/scanner/components/IngredientReviewTable';
import { useScanStore } from '../../store/useScanStore';

export function ScanResultsPage() {
  const { scanId } = useParams();
  const currentScan = useScanStore((s) => s.currentScan);
  const isLoading = useScanStore((s) => s.isLoading);
  const isConfirming = useScanStore((s) => s.isConfirming);
  const fetchScanById = useScanStore((s) => s.fetchScanById);
  const confirmCurrentScan = useScanStore((s) => s.confirmCurrentScan);

  const [editableItems, setEditableItems] = useState([]);
  const [loadError, setLoadError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [confirmError, setConfirmError] = useState('');
  const [toastMessage, setToastMessage] = useState('');

  useEffect(() => {
    let active = true;
    setLoadError('');

    const request = new window.AbortController();
    fetchScanById(scanId, request.signal)
      .then((scan) => {
        if (!active) return;
        const sourceList =
          scan.status === 'confirmed'
            ? scan.confirmedIngredients
            : scan.detectedIngredients;
        setEditableItems(
          (sourceList || []).map((item) => ({
            ...item,
            quantity: item.quantity ?? '',
            unit: item.unit ?? '',
          }))
        );
      })
      .catch((err) => {
        if (active) {
          setLoadError(err?.message || 'Unable to load scan details.');
        }
      });

    return () => {
      active = false;
      request.abort();
    };
  }, [scanId, fetchScanById, attempt]);

  const handleConfirm = async () => {
    setConfirmError('');

    const payload = editableItems
      .map((item) => ({
        itemId: item.itemId,
        name: item.name.trim(),
        category: item.category,
        quantity:
          item.quantity === '' || item.quantity === null
            ? null
            : Number(item.quantity),
        unit: item.unit || null,
      }))
      .filter((item) => item.name.length > 0);

    if (payload.length === 0) {
      setConfirmError('Please keep or add at least one ingredient before confirming.');
      return;
    }

    const invalidQty = payload.find(
      (item) =>
        item.quantity !== null &&
        (!Number.isFinite(item.quantity) || item.quantity <= 0)
    );
    if (invalidQty) {
      setConfirmError('Quantities must be positive numbers when provided.');
      return;
    }

    try {
      const { scan } = await confirmCurrentScan(scanId, payload);
      setEditableItems(
        (scan.confirmedIngredients || []).map((item) => ({
          ...item,
          quantity: item.quantity ?? '',
          unit: item.unit ?? '',
        }))
      );
      setToastMessage('Ingredients confirmed and saved.');
    } catch (err) {
      setConfirmError(err?.message || 'Unable to confirm ingredients.');
    }
  };

  return (
    <AppLayout title="Scan Results" activeItem="scans">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/app/scans"
            className="inline-flex min-h-[40px] items-center gap-2 text-sm font-medium text-text-secondary hover:text-text-primary"
          >
            <ArrowLeft className="h-4 w-4 text-accent-primary" aria-hidden="true" />
            <span>Back to Scan History</span>
          </Link>

          <Link to="/app/scan">
            <Button variant="secondary">New Scan</Button>
          </Link>
        </div>

        {isLoading ? (
          <div className="space-y-4">
            <LoadingSkeleton className="h-24 w-full rounded-3xl" />
            <LoadingSkeleton className="h-48 w-full rounded-3xl" />
          </div>
        ) : loadError ? (
          <ErrorState
            title="Unable to Load Scan"
            message={loadError}
            onRetry={() => setAttempt(n => n + 1)}
          />
        ) : currentScan?.id === scanId ? (
          <div className="space-y-6">
            {/* Scan Summary Header */}
            <section className="rounded-3xl border border-border-primary bg-bg-secondary p-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="text-xs uppercase tracking-wider text-text-secondary">
                    Source: <strong className="text-text-primary capitalize">{currentScan.source}</strong>
                    {currentScan.model ? ` • Model: ${currentScan.model}` : ''}
                  </span>
                  <p className="mt-1 text-xs text-text-secondary">
                    Created{' '}
                    {currentScan.createdAt
                      ? new Date(currentScan.createdAt).toLocaleString()
                      : 'recently'}
                  </p>
                </div>

                {currentScan.status === 'confirmed' && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-success/40 bg-success/10 px-3.5 py-1 text-xs font-semibold text-success">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Confirmed
                  </span>
                )}
              </div>

              {currentScan.warnings?.length > 0 && (
                <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-text-primary">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
                  <ul className="space-y-1">
                    {currentScan.warnings.map((w, idx) => (
                      <li key={idx}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}
            </section>

            {currentScan.status === 'failed' || currentScan.status === 'processing' ? (
              <p role="status" className="text-sm text-text-secondary">
                {currentScan.status === 'failed'
                  ? 'This scan failed. Start a new scan or enter ingredients manually.'
                  : 'This scan is still processing. Check back in Scan History.'}
              </p>
            ) : (
              <section className="rounded-3xl border border-border-primary bg-bg-secondary p-6 sm:p-8">
                <IngredientReviewTable
                  items={editableItems}
                  onChange={setEditableItems}
                  onConfirm={handleConfirm}
                  isConfirming={isConfirming}
                  isConfirmed={currentScan.status === 'confirmed'}
                  showCertainty={currentScan.source !== 'manual'}
                  error={confirmError}
                />
              </section>
            )}
            {currentScan.status === 'confirmed' && (
              <ScanImport key={scanId} scan={currentScan} />
            )}
          </div>
        ) : null}
      </div>

      <Toast
        message={toastMessage}
        type="success"
        onDismiss={() => setToastMessage('')}
      />
    </AppLayout>
  );
}
