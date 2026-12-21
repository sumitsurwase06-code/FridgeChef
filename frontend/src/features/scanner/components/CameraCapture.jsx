import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, Check, RefreshCw, RotateCcw, X, AlertCircle } from 'lucide-react';
import { Button } from '../../../components/ui/Button';

export function CameraCapture({ onCaptureConfirmed, onClose }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);

  const [facingMode, setFacingMode] = useState('environment');
  const [cameraError, setCameraError] = useState('');
  const [isStarting, setIsStarting] = useState(true);
  const [capturedUrl, setCapturedUrl] = useState('');
  const [capturedFile, setCapturedFile] = useState(null);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  }, []);

  const startCamera = useCallback(
    async (mode) => {
      stopStream();
      setIsStarting(true);
      setCameraError('');

      if (!navigator.mediaDevices?.getUserMedia) {
        setIsStarting(false);
        setCameraError(
          'Camera access is not supported in this browser. Please upload a photo or use manual entry.'
        );
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: mode } },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch (err) {
        const msg =
          err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError'
            ? 'Camera permission was denied. Allow camera access in your browser settings or upload an image instead.'
            : 'Unable to access a camera device. Please upload an image or enter ingredients manually.';
        setCameraError(msg);
      } finally {
        setIsStarting(false);
      }
    },
    [stopStream]
  );

  useEffect(() => {
    startCamera(facingMode);
    return () => {
      stopStream();
    };
  }, [facingMode, startCamera, stopStream]);

  useEffect(() => {
    return () => {
      if (capturedUrl) {
        URL.revokeObjectURL(capturedUrl);
      }
    };
  }, [capturedUrl]);

  const handleCapture = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    const width = video.videoWidth || 1280;
    const height = video.videoHeight || 720;
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, width, height);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new globalThis.File([blob], `fridgechef-capture-${Date.now()}.jpg`, {
          type: 'image/jpeg',
        });
        const nextUrl = URL.createObjectURL(blob);
        if (capturedUrl) URL.revokeObjectURL(capturedUrl);
        setCapturedUrl(nextUrl);
        setCapturedFile(file);
        stopStream();
      },
      'image/jpeg',
      0.9
    );
  };

  const handleRetake = () => {
    if (capturedUrl) {
      URL.revokeObjectURL(capturedUrl);
      setCapturedUrl('');
    }
    setCapturedFile(null);
    startCamera(facingMode);
  };

  const handleConfirm = () => {
    if (!capturedFile) return;
    stopStream();
    onCaptureConfirmed(capturedFile);
  };

  const handleCancel = () => {
    stopStream();
    onClose?.();
  };

  return (
    <div className="overflow-hidden rounded-3xl border border-border-primary bg-surface-primary">
      <div className="flex items-center justify-between border-b border-border-primary px-5 py-3.5">
        <span className="font-display text-sm font-bold text-text-primary">
          Camera Capture
        </span>
        <button
          type="button"
          onClick={handleCancel}
          aria-label="Close camera"
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-text-secondary hover:bg-surface-elevated hover:text-text-primary"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {cameraError ? (
        <div className="p-6">
          <div
            role="alert"
            className="flex items-start gap-3 rounded-2xl border border-error/40 bg-error/10 p-4 text-sm text-text-primary"
          >
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-error" aria-hidden="true" />
            <div>
              <p className="font-semibold">Camera Unavailable</p>
              <p className="mt-1 text-xs text-text-secondary">{cameraError}</p>
            </div>
          </div>
          <div className="mt-4 flex justify-end">
            <Button variant="secondary" onClick={handleCancel}>
              Back to Upload
            </Button>
          </div>
        </div>
      ) : capturedUrl ? (
        <div>
          <div className="aspect-video w-full bg-bg-primary">
            <img
              src={capturedUrl}
              alt="Captured still ingredient photograph"
              className="h-full w-full object-contain"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-primary px-5 py-4">
            <Button variant="secondary" icon={RotateCcw} onClick={handleRetake}>
              Retake
            </Button>
            <Button variant="primary" icon={Check} onClick={handleConfirm}>
              Use Photograph
            </Button>
          </div>
        </div>
      ) : (
        <div>
          <div className="relative aspect-video w-full bg-bg-primary">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="h-full w-full object-cover"
            />
            {isStarting && (
              <div className="absolute inset-0 flex items-center justify-center bg-bg-primary/80 text-xs text-text-secondary">
                Starting camera...
              </div>
            )}
          </div>
          <canvas ref={canvasRef} className="hidden" />
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-primary px-5 py-4">
            <Button
              variant="secondary"
              icon={RefreshCw}
              onClick={() =>
                setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))
              }
            >
              Switch Camera
            </Button>
            <Button
              variant="primary"
              icon={Camera}
              onClick={handleCapture}
              disabled={isStarting}
            >
              Capture Photograph
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
