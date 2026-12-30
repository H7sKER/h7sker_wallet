import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import jsQR from 'jsqr';
import { Camera, ImagePlus, QrCode, X } from 'lucide-react';
import { parseQRPaymentPayload, type ParsedQRPayment } from '../utils/walletLogic';
import { playErrorSound, playSuccessSound, playTap } from '../utils/sound';

interface QRScanModalProps {
  open: boolean;
  onClose: () => void;
  onDecoded: (payload: ParsedQRPayment) => void;
}

export function QRScanModal({ open, onClose, onDecoded }: QRScanModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manualInput, setManualInput] = useState('');
  const [error, setError] = useState<string | null>(null);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  const handleDecodedRaw = useCallback(
    (raw: string): boolean => {
      const parsed = parseQRPaymentPayload(raw);
      if (!parsed) {
        setError('Invalid H7SKER QR code. Try another image or enter @username.');
        playErrorSound();
        return false;
      }
      playSuccessSound();
      stopCamera();
      onDecoded(parsed);
      onClose();
      return true;
    },
    [onClose, onDecoded, stopCamera]
  );

  useEffect(() => {
    if (!open) {
      stopCamera();
      setError(null);
      setCameraError(null);
      setManualInput('');
      return;
    }

    let cancelled = false;

    const scanFrame = () => {
      if (cancelled) return;
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
        const w = video.videoWidth;
        const h = video.videoHeight;
        if (w > 0 && h > 0) {
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (ctx) {
            ctx.drawImage(video, 0, 0, w, h);
            const imageData = ctx.getImageData(0, 0, w, h);
            const code = jsQR(imageData.data, w, h, { inversionAttempts: 'dontInvert' });
            if (code?.data) {
              const ok = handleDecodedRaw(code.data);
              if (ok) return;
            }
          }
        }
      }
      rafRef.current = requestAnimationFrame(scanFrame);
    };

    const startCamera = async () => {
      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== 'function'
      ) {
        setCameraError('Upload a QR image or paste the code below.');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setCameraActive(true);
        setCameraError(null);
        rafRef.current = requestAnimationFrame(scanFrame);
      } catch {
        if (!cancelled) {
          setCameraError('Allow camera access, or upload a QR image below.');
        }
      }
    };

    startCamera();

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [open, stopCamera, handleDecodedRaw]);

  const handleImageUpload = (file: File | undefined) => {
    if (!file) return;
    setError(null);
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const maxSide = 1280;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          setError('Unable to read image.');
          playErrorSound();
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const imageData = ctx.getImageData(0, 0, w, h);
        const code = jsQR(imageData.data, w, h, { inversionAttempts: 'attemptBoth' });
        if (code?.data) {
          handleDecodedRaw(code.data);
        } else {
          playErrorSound();
          setError('No QR code found in that image.');
        }
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      playErrorSound();
      setError('Could not load the selected image.');
    };
    img.src = url;
  };

  const handleManualSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    handleDecodedRaw(manualInput);
  };

  if (!open) return null;

  const handleDismiss = () => {
    playTap();
    stopCamera();
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Scan QR"
      onClick={handleDismiss}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-md p-0 sm:p-4 safe-top-pad"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white text-black rounded-t-[28px] sm:rounded-[28px] flex flex-col max-h-[88dvh] overflow-hidden animate-sheet-up shadow-2xl"
      >
        <div className="shrink-0 bg-white border-b border-neutral-100">
          <div className="flex justify-center pt-2.5 pb-1 sm:hidden">
            <div className="w-10 h-1 rounded-full bg-neutral-200" />
          </div>
          <div className="flex items-center justify-between px-5 py-3.5 sm:py-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-black text-white flex items-center justify-center">
                <QrCode className="w-4 h-4" />
              </div>
              <div>
                <h2 className="font-display text-base font-extrabold leading-tight">Scan QR</h2>
                <p className="text-[11px] text-neutral-500">Pay any H7SKER wallet</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Close"
              className="w-9 h-9 rounded-full bg-neutral-100 hover:bg-neutral-200 active:scale-90 text-black flex items-center justify-center transition-all cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 scroll-touch px-5 pt-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] space-y-5">
          {/* Camera Viewport */}
          <div className="relative rounded-2xl overflow-hidden bg-black aspect-square flex items-center justify-center border border-neutral-200">
            <video
              ref={videoRef}
              playsInline
              muted
              className={`w-full h-full object-cover ${cameraActive ? 'opacity-100' : 'opacity-0'} transition-opacity duration-300`}
            />
            <canvas ref={canvasRef} className="hidden" />

            {cameraActive && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="w-52 h-52 rounded-2xl border-2 border-white/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)] animate-scan-pulse" />
              </div>
            )}

            {!cameraActive && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 p-6 text-center text-white">
                <div className="w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center">
                  <Camera className="w-6 h-6 text-white/80" />
                </div>
                <p className="text-xs text-neutral-300 max-w-[240px]">
                  {cameraError || 'Starting camera...'}
                </p>
              </div>
            )}
          </div>

          {/* Upload Gallery Image */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              handleImageUpload(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => {
              playTap();
              fileInputRef.current?.click();
            }}
            className="w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-2xl bg-neutral-100 hover:bg-neutral-200 active:scale-[0.98] text-black text-xs font-bold transition-all cursor-pointer"
          >
            <ImagePlus className="w-4 h-4" />
            Upload QR Image
          </button>

          {/* Manual Paste */}
          <form onSubmit={handleManualSubmit} className="space-y-2">
            <label htmlFor="qr-manual-input" className="block text-[11px] font-bold text-neutral-500 uppercase tracking-wider">
              Or enter @username / link
            </label>
            <div className="flex items-center gap-2">
              <input
                id="qr-manual-input"
                type="text"
                value={manualInput}
                onChange={(e) => {
                  setManualInput(e.target.value);
                  setError(null);
                }}
                placeholder="@username"
                className="flex-1 px-3.5 py-3 rounded-2xl bg-neutral-100 text-black placeholder:text-neutral-400 border-2 border-transparent focus:border-black focus:bg-white outline-none font-mono text-xs"
              />
              <button
                type="submit"
                disabled={!manualInput.trim()}
                className="px-5 py-3 rounded-2xl bg-black hover:bg-neutral-800 active:scale-95 disabled:opacity-40 text-white text-xs font-bold transition-all cursor-pointer shrink-0"
              >
                Use
              </button>
            </div>
          </form>

          {error && (
            <p role="alert" className="text-xs font-semibold text-rose-600 text-center">
              {error}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
