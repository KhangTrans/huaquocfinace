import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Camera, Check, RotateCcw, X, AlertCircle, ShieldCheck } from 'lucide-react';

export default function SelfieCameraModal({ mode, submitting, onCancel, onConfirm }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [cameraError, setCameraError] = useState('');
  const [cameraReady, setCameraReady] = useState(false);
  const [capturedPhoto, setCapturedPhoto] = useState('');
  const [flashing, setFlashing] = useState(false);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  };

  const startCamera = async () => {
    setCameraError('');
    setCameraReady(false);
    stopCamera();
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError('Trình duyệt không hỗ trợ mở camera trực tiếp.');
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 720 },
          height: { ideal: 960 },
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setCameraReady(true);
      }
    } catch {
      setCameraError(
        'Không thể truy cập camera. Vui lòng cấp quyền Camera cho trình duyệt để chấm công.'
      );
    }
  };

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    startCamera();

    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !submitting) {
        stopCamera();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
      stopCamera();
    };
  }, []);

  const handleCapture = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;

    const maxWidth = 640;
    const scale = Math.min(1, maxWidth / video.videoWidth);
    const width = Math.round(video.videoWidth * scale);
    const height = Math.round(video.videoHeight * scale);

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');

    ctx.save();
    ctx.translate(width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, width, height);
    ctx.restore();

    const stamp = new Intl.DateTimeFormat('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(new Date());
    const label = `${mode === 'check-in' ? 'CHECK-IN' : 'CHECK-OUT'} • ${stamp}`;

    const grad = ctx.createLinearGradient(0, height - 56, 0, height);
    grad.addColorStop(0, 'rgba(9, 11, 16, 0)');
    grad.addColorStop(1, 'rgba(9, 11, 16, 0.88)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, height - 56, width, 56);

    ctx.fillStyle = '#F3D57A';
    ctx.font = '600 13px system-ui, -apple-system, sans-serif';
    ctx.fillText(label, 14, height - 16);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
    setFlashing(true);
    setTimeout(() => setFlashing(false), 260);
    setCapturedPhoto(dataUrl);
    stopCamera();
  };

  const handleRetake = () => {
    setCapturedPhoto('');
    startCamera();
  };

  const handleClose = () => {
    stopCamera();
    onCancel();
  };

  const isCheckIn = mode === 'check-in';

  return createPortal(
    <div
      className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-md flex items-center justify-center p-0 sm:p-4 animate-backdrop"
      onClick={() => {
        if (!submitting) handleClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="flex flex-col h-dvh sm:h-auto sm:max-h-[92dvh] w-full sm:max-w-[420px] bg-[#0D1119] sm:rounded-3xl sm:border sm:border-white/10 shadow-[0_24px_80px_rgba(0,0,0,0.75)] overflow-hidden animate-modal-pop"
      >
        {/* Header */}
        <div className="shrink-0 px-5 py-4 flex items-center justify-between border-b border-white/[0.08] bg-[#111622]">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                isCheckIn
                  ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300'
                  : 'bg-rose-500/15 border-rose-400/30 text-rose-300'
              }`}
            >
              <Camera className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-sm text-[#F5F2EB] truncate">
                  Xác thực Selfie
                </h3>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-semibold tracking-wide uppercase ${
                    isCheckIn
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30'
                      : 'bg-rose-500/15 text-rose-300 border border-rose-400/30'
                  }`}
                >
                  {isCheckIn ? 'Vào ca' : 'Ra ca'}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 truncate mt-0.5">
                Đưa khuôn mặt vào giữa khung hình
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={submitting}
            className="w-8 h-8 rounded-full bg-white/[0.07] hover:bg-white/[0.14] border border-white/10 flex items-center justify-center text-slate-300 hover:text-white transition cursor-pointer shrink-0"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Camera Viewport */}
        <div className="flex-1 sm:flex-none p-3 sm:p-4 bg-[#090C12] flex items-center justify-center min-h-0">
          <div className="relative w-full h-full sm:h-auto sm:aspect-[3/4] max-h-[60dvh] rounded-2xl overflow-hidden bg-black border border-white/10 shadow-inner flex items-center justify-center">
            {flashing && (
              <div className="pointer-events-none absolute inset-0 z-20 bg-white animate-shutter" />
            )}

            {cameraError ? (
              <div className="p-6 text-center text-slate-200 space-y-3 max-w-xs">
                <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center mx-auto">
                  <AlertCircle className="w-6 h-6 text-amber-300" />
                </div>
                <p className="text-xs sm:text-sm leading-relaxed text-slate-300">{cameraError}</p>
                <button
                  type="button"
                  onClick={startCamera}
                  className="px-4 py-2 rounded-xl bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 border border-[#D4AF37]/40 text-xs font-semibold text-[#F3D57A] transition cursor-pointer"
                >
                  Thử mở lại camera
                </button>
              </div>
            ) : capturedPhoto ? (
              <>
                <img
                  src={capturedPhoto}
                  alt="Ảnh selfie chấm công"
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/65 backdrop-blur-md border border-emerald-400/35 text-[11px] font-semibold text-emerald-300">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Ảnh đã sẵn sàng
                </div>
              </>
            ) : (
              <>
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="w-full h-full object-cover -scale-x-100"
                />

                {/* Live indicator */}
                {cameraReady && (
                  <div className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-md border border-white/15 text-[10px] font-semibold tracking-wider text-white uppercase">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    Camera trực tiếp
                  </div>
                )}

                {/* Khung định vị khuôn mặt */}
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="w-48 h-64 sm:w-52 sm:h-68 rounded-[48%] border-2 border-dashed border-[#F3D57A]/70 shadow-[0_0_0_9999px_rgba(9,12,18,0.28)]" />
                </div>

                {!cameraReady && (
                  <div className="absolute inset-0 bg-[#090B10]/80 flex flex-col items-center justify-center gap-2 text-xs text-[#F3D57A]">
                    <div className="w-7 h-7 rounded-full border-2 border-[#F3D57A]/30 border-t-[#F3D57A] animate-spin" />
                    <span>Đang mở camera...</span>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="shrink-0 px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] bg-[#111622] border-t border-white/[0.08] space-y-3">
          {!capturedPhoto ? (
            <>
              <div className="flex items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-4 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-slate-200 text-xs font-semibold transition cursor-pointer min-w-[76px]"
                >
                  Hủy
                </button>

                <button
                  type="button"
                  onClick={handleCapture}
                  disabled={!cameraReady || Boolean(cameraError)}
                  className="w-16 h-16 rounded-full bg-gradient-to-br from-[#F3D57A] via-[#D4AF37] to-[#A67C1E] p-1 flex items-center justify-center shadow-[0_0_24px_rgba(212,175,55,0.4)] hover:brightness-110 active:scale-95 disabled:opacity-40 transition cursor-pointer"
                  aria-label="Chụp ảnh"
                >
                  <span className="w-full h-full rounded-full border-[2.5px] border-[#0D1119] flex items-center justify-center text-[#0D1119]">
                    <Camera className="w-6 h-6" />
                  </span>
                </button>

                <div className="min-w-[76px]" />
              </div>
              <p className="text-[11px] text-slate-400 text-center">
                Chụp ảnh trực tiếp từ camera để xác nhận có mặt
              </p>
            </>
          ) : (
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleRetake}
                disabled={submitting}
                className="flex-1 inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/12 text-slate-100 text-sm font-semibold transition cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="w-4 h-4" />
                Chụp lại
              </button>
              <button
                type="button"
                onClick={() => onConfirm(capturedPhoto)}
                disabled={submitting}
                className={`flex-[1.25] inline-flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold shadow-lg transition cursor-pointer disabled:opacity-60 ${
                  isCheckIn
                    ? 'bg-gradient-to-r from-[#E6C667] to-[#C49A2C] hover:brightness-105 text-[#0B0E14]'
                    : 'bg-gradient-to-r from-rose-600 to-red-700 hover:brightness-110 text-white'
                }`}
              >
                <Check className="w-4 h-4 stroke-[2.5]" />
                {submitting
                  ? 'Đang gửi...'
                  : isCheckIn
                    ? 'Xác nhận vào ca'
                    : 'Xác nhận ra ca'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
