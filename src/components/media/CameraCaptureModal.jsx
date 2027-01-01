import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Camera, RefreshCw, Check, X, SwitchCamera, AlertCircle } from 'lucide-react';

export default function CameraCaptureModal({
  title = 'Chụp ảnh minh chứng',
  subtitle = 'Đưa giấy tờ hoặc bill vào khung hình rõ nét',
  onCancel,
  onCapture,
}) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);

  const [facingMode, setFacingMode] = useState('environment');
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [captured, setCaptured] = useState(null);
  const [flash, setFlash] = useState(false);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  const startCamera = useCallback(
    async (mode) => {
      setError('');
      setReady(false);
      stopCamera();

      if (!navigator.mediaDevices?.getUserMedia) {
        setError('Trình duyệt không hỗ trợ mở camera trực tiếp. Bạn hãy dùng nút "Chọn ảnh" thay thế.');
        return;
      }

      try {
        let stream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: mode }, width: { ideal: 1280 }, height: { ideal: 960 } },
            audio: false,
          });
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          setReady(true);
        }
      } catch (err) {
        if (err.name === 'NotAllowedError') {
          setError('Bạn đã từ chối quyền Camera. Vui lòng cấp quyền hoặc dùng nút "Chọn ảnh".');
        } else {
          setError('Không thể mở camera trên thiết bị này. Bạn có thể chọn ảnh từ máy.');
        }
      }
    },
    [stopCamera]
  );

  useEffect(() => {
    startCamera(facingMode);
    return () => stopCamera();
  }, [facingMode, startCamera, stopCamera]);

  function handleSnap() {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !ready) return;

    const vw = video.videoWidth || 1280;
    const vh = video.videoHeight || 960;
    const maxDim = 1280;
    const scale = Math.min(1, maxDim / Math.max(vw, vh));
    const w = Math.round(vw * scale);
    const h = Math.round(vh * scale);

    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, w, h);

    setFlash(true);
    setTimeout(() => setFlash(false), 240);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
    setCaptured(dataUrl);
    stopCamera();
  }

  function handleRetake() {
    setCaptured(null);
    startCamera(facingMode);
  }

  function handleSwitchCamera() {
    setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'));
  }

  function handleConfirm() {
    if (!captured) return;
    onCapture(captured);
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-md flex items-center justify-center p-3 animate-backdrop"
      onClick={() => {
        stopCamera();
        onCancel();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-3xl bg-[#0D1119] border border-white/10 overflow-hidden shadow-[0_24px_80px_rgba(0,0,0,0.75)] animate-modal-pop"
      >
        {/* Header */}
        <div className="px-4 py-3.5 border-b border-white/10 flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#F9E498]">{title}</h3>
            <p className="text-[11px] text-slate-400">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onCancel();
            }}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Camera / Preview Viewport */}
        <div className="relative bg-black aspect-[4/3] w-full flex items-center justify-center overflow-hidden">
          {error ? (
            <div className="p-6 text-center space-y-2">
              <AlertCircle className="w-8 h-8 text-amber-400 mx-auto" />
              <p className="text-xs text-slate-300 leading-relaxed">{error}</p>
            </div>
          ) : captured ? (
            <img src={captured} alt="Ảnh vừa chụp" className="w-full h-full object-contain" />
          ) : (
            <>
              <video
                ref={videoRef}
                playsInline
                muted
                className="w-full h-full object-cover"
              />
              {!ready && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/60 text-xs text-slate-300">
                  Đang mở camera...
                </div>
              )}
              {ready && (
                <button
                  type="button"
                  onClick={handleSwitchCamera}
                  className="absolute top-3 right-3 p-2.5 rounded-full bg-black/60 hover:bg-black/80 border border-white/20 text-white cursor-pointer"
                  title="Đổi camera trước / sau"
                >
                  <SwitchCamera className="w-4 h-4" />
                </button>
              )}
            </>
          )}
          {flash && <div className="absolute inset-0 bg-white animate-shutter pointer-events-none" />}
          <canvas ref={canvasRef} className="hidden" />
        </div>

        {/* Footer Actions */}
        <div className="p-4 flex items-center gap-2.5 bg-[#0C1018]">
          {captured ? (
            <>
              <button
                type="button"
                onClick={handleRetake}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                Chụp lại
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl gold-btn text-xs font-bold cursor-pointer"
              >
                <Check className="w-4 h-4" />
                Dùng ảnh này
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={!ready || Boolean(error)}
              onClick={handleSnap}
              className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl gold-btn text-sm font-bold cursor-pointer disabled:opacity-40"
            >
              <Camera className="w-4 h-4" />
              Chụp ảnh ngay
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
