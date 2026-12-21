import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Camera,
  History,
  PenLine,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { AppLayout } from '../../layouts/AppLayout';
import { CameraCapture } from '../../features/scanner/components/CameraCapture';
import { ImageDropzone } from '../../features/scanner/components/ImageDropzone';
import { ImagePreview } from '../../features/scanner/components/ImagePreview';
import { IngredientEditor } from '../../features/scanner/components/IngredientEditor';
import { ScanProgress } from '../../features/scanner/components/ScanProgress';
import { createEmptyIngredientRow } from '../../features/scanner/utils/scannerConstants';
import { useScanStore } from '../../store/useScanStore';

export function ScanIngredientsPage() {
  const navigate = useNavigate();
  const scanImage = useScanStore((s) => s.scanImage);
  const submitManualScan = useScanStore((s) => s.submitManualScan);
  const isScanning = useScanStore((s) => s.isScanning);
  const isConfirming = useScanStore((s) => s.isConfirming);

  const [mode, setMode] = useState('upload'); // 'upload' | 'camera' | 'manual'
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [sourceType, setSourceType] = useState('upload');
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [scanError, setScanError] = useState('');

  const [manualItems, setManualItems] = useState([createEmptyIngredientRow()]);
  const [manualError, setManualError] = useState('');

  const abortControllerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
      abortControllerRef.current?.abort();
    };
  }, [previewUrl]);

  const setFileWithPreview = (file, src) => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setSourceType(src);
    setScanError('');
  };

  const clearSelectedFile = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setSelectedFile(null);
    setPreviewUrl('');
    setScanError('');
  };

  const handleScanSubmit = async () => {
    if (!selectedFile || isScanning) return;
    if (!privacyAccepted) {
      setScanError(
        'Please confirm the AI processing disclosure before submitting your photograph.'
      );
      return;
    }

    setScanError('');
    const controller = new globalThis.AbortController();
    abortControllerRef.current = controller;

    try {
      const scan = await scanImage({
        file: selectedFile,
        source: sourceType,
        signal: controller.signal,
      });
      navigate(`/app/scans/${scan.id}`);
    } catch (err) {
      if (err?.name !== 'CanceledError' && err?.code !== 'ERR_CANCELED') {
        setScanError(
          err?.message || 'Unable to recognize ingredients. You can retry or enter them manually.'
        );
      }
    } finally {
      abortControllerRef.current = null;
    }
  };

  const handleCancelScan = () => {
    abortControllerRef.current?.abort();
  };

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    if (isConfirming) return;
    setManualError('');

    const cleaned = manualItems
      .map((item) => ({
        name: item.name.trim(),
        category: item.category,
        quantity: item.quantity === '' || item.quantity === null ? null : Number(item.quantity),
        unit: item.unit || null,
      }))
      .filter((item) => item.name.length > 0);

    if (cleaned.length === 0) {
      setManualError('Please enter at least one ingredient name.');
      return;
    }

    const invalidQty = cleaned.find(
      (item) => item.quantity !== null && (!Number.isFinite(item.quantity) || item.quantity <= 0)
    );
    if (invalidQty) {
      setManualError('Quantities must be positive numbers when provided.');
      return;
    }

    try {
      const scan = await submitManualScan(cleaned);
      navigate(`/app/scans/${scan.id}`);
    } catch (err) {
      setManualError(err?.message || 'Unable to save manual ingredients.');
    }
  };

  return (
    <AppLayout title="Scan Ingredients" activeItem="scan">
      <div className="mx-auto max-w-4xl space-y-8">
        {/* Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="font-display text-3xl font-extrabold tracking-tight text-text-primary sm:text-4xl">
              Intelligent Scanner<span className="text-accent-primary">.</span>
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-text-secondary">
              Upload an ingredient photograph, capture one with your camera, or enter
              ingredients manually to prepare your kitchen scan record.
            </p>
          </div>

          <Link to="/app/scans">
            <Button variant="secondary" icon={History}>
              Scan History
            </Button>
          </Link>
        </div>

        {/* Mode Switcher */}
        <div
          role="tablist"
          aria-label="Scanner input methods"
          className="inline-flex flex-wrap gap-2 rounded-2xl border border-border-primary bg-bg-secondary p-1.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'upload'}
            onClick={() => setMode('upload')}
            disabled={isScanning}
            className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors ${
              mode === 'upload'
                ? 'bg-accent-primary text-text-on-accent'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>Upload Photo</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mode === 'camera'}
            onClick={() => setMode('camera')}
            disabled={isScanning}
            className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors ${
              mode === 'camera'
                ? 'bg-accent-primary text-text-on-accent'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            <Camera className="h-4 w-4" aria-hidden="true" />
            <span>Use Camera</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mode === 'manual'}
            onClick={() => setMode('manual')}
            disabled={isScanning}
            className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors ${
              mode === 'manual'
                ? 'bg-accent-primary text-text-on-accent'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            <PenLine className="h-4 w-4" aria-hidden="true" />
            <span>Manual Entry</span>
          </button>
        </div>

        {/* Active Panel */}
        {mode === 'manual' ? (
          <form
            onSubmit={handleManualSubmit}
            className="space-y-6 rounded-3xl border border-border-primary bg-bg-secondary p-6 sm:p-8"
          >
            <div>
              <h3 className="font-display text-lg font-bold text-text-primary">
                Manual Ingredient Entry
              </h3>
              <p className="mt-1 text-xs text-text-secondary">
                Add your ingredients directly without using external AI recognition.
              </p>
            </div>

            {manualError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-error/40 bg-error/10 px-4 py-3 text-xs text-text-primary"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-error" aria-hidden="true" />
                <span>{manualError}</span>
              </div>
            )}

            <IngredientEditor
              items={manualItems}
              onChange={setManualItems}
              showCertainty={false}
              disabled={isConfirming}
            />

            <div className="flex justify-end border-t border-border-primary pt-5">
              <Button type="submit" variant="primary" disabled={isConfirming}>
                {isConfirming ? 'Saving Ingredients...' : 'Confirm Ingredients'}
              </Button>
            </div>
          </form>
        ) : mode === 'camera' && !selectedFile ? (
          <CameraCapture
            onCaptureConfirmed={(file) => {
              setFileWithPreview(file, 'camera');
              setMode('upload');
            }}
            onClose={() => setMode('upload')}
          />
        ) : isScanning ? (
          <ScanProgress previewUrl={previewUrl} onCancel={handleCancelScan} />
        ) : (
          <div className="space-y-6">
            {selectedFile ? (
              <ImagePreview
                previewUrl={previewUrl}
                fileName={selectedFile.name}
                fileSizeBytes={selectedFile.size}
                onReplace={clearSelectedFile}
                onRemove={clearSelectedFile}
              />
            ) : (
              <ImageDropzone
                onFileSelected={(file) => setFileWithPreview(file, 'upload')}
              />
            )}

            {/* Privacy & Limitation Disclosure */}
            <div className="rounded-2xl border border-border-primary bg-bg-secondary p-5">
              <div className="flex items-start gap-3">
                <ShieldCheck
                  className="mt-0.5 h-5 w-5 shrink-0 text-accent-primary"
                  aria-hidden="true"
                />
                <div className="space-y-2 text-xs leading-relaxed text-text-secondary">
                  <p>
                    <strong className="text-text-primary">
                      Privacy &amp; AI Processing Notice:
                    </strong>{' '}
                    When you select Scan Ingredients, your photograph is stripped of EXIF
                    metadata and sent to our external AI vision provider (Google Gemini)
                    for ingredient detection. Raw photos are not permanently stored by
                    FridgeChef AI, though external provider retention policies apply.
                  </p>
                  <p>
                    AI detections and quantity estimates are visual approximations only
                    and cannot verify freshness, expiration, or allergen safety.
                  </p>
                </div>
              </div>

              {selectedFile && (
                <label className="mt-4 flex cursor-pointer items-center gap-3 border-t border-border-primary pt-4 text-xs text-text-primary">
                  <input
                    type="checkbox"
                    checked={privacyAccepted}
                    onChange={(e) => setPrivacyAccepted(e.target.checked)}
                    className="h-4 w-4 accent-accent-primary"
                  />
                  <span>
                    I understand this image will be processed by an external AI provider.
                  </span>
                </label>
              )}
            </div>

            {scanError && (
              <div
                role="alert"
                className="flex flex-col justify-between gap-3 rounded-2xl border border-error/40 bg-error/10 p-4 text-xs text-text-primary sm:flex-row sm:items-center"
              >
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-error" aria-hidden="true" />
                  <span>{scanError}</span>
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button
                    variant="secondary"
                    onClick={() => setMode('manual')}
                  >
                    Enter Manually
                  </Button>
                </div>
              </div>
            )}

            {selectedFile && (
              <div className="flex justify-end">
                <Button
                  variant="primary"
                  icon={Sparkles}
                  onClick={handleScanSubmit}
                  disabled={!privacyAccepted || isScanning}
                >
                  Scan Ingredients
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
