import { useEffect, useRef, useState } from 'react';
import { Camera, Check, RotateCcw, X, AlertCircle } from 'lucide-react';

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
    startCamera();
    return () => stopCamera();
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

    ctx.fillStyle = 'rgba(9, 11, 16, 0.82)';
    ctx.fillRect(0, height - 38, width, 38);
    ctx.fillStyle = '#F3D57A';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(label, 12, height - 14);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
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

  return (
    <div className="fixed inset-0 z-50 bg-[#090B10] sm:bg-black/85 sm:backdrop-blur-md flex flex-col sm:items-center sm:justify-center sm:p-4 animate-backdrop">
      <div className="flex flex-col h-dvh sm:h-auto w-full sm:max-w-md bg-[#0E121B] sm:rounded-3xl sm:border sm:border-[#D4AF37]/30 sm:shadow-2xl sm:overflow-hidden animate-modal-pop">
        <div className="px-4 py-3.5 sm:px-5 sm:py-4 flex items-center justify-between text-[#F5F2EB] border-b border-[#D4AF37]/15">
          <div className="flex items-center gap-2">
            <Camera className="w-5 h-5 text-[#F3D57A]" />
            <h3 className="font-semibold text-base sm:text-sm">
              {isCheckIn ? 'Xác thực Selfie • Vào ca' : 'Xác thực Selfie • Ra ca'}
            </h3>
          </div>
          <button
            onClick={handleClose}
            disabled={submitting}
            className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 sm:flex-none relative bg-black flex items-center justify-center overflow-hidden sm:aspect-3/4">
          {flashing && (
            <div className="pointer-events-none absolute inset-0 z-20 bg-[#FFF8DC] animate-shutter" />
          )}
          {cameraError ? (
            <div className="p-6 text-center text-slate-200 space-y-3 max-w-xs">
              <AlertCircle className="w-10 h-10 text-[#F3D57A] mx-auto" />
              <p className="text-sm leading-relaxed">{cameraError}</p>
              <button
                onClick={startCamera}
                className="px-4 py-2 rounded-xl border border-[#D4AF37]/40 text-sm text-[#F3D57A] cursor-pointer"
              >
                Thử mở lại camera
              </button>
            </div>
          ) : capturedPhoto ? (
            <img
              src={capturedPhoto}
              alt="Ảnh selfie chấm công"
              className="w-full h-full object-cover"
            />
          ) : (
            <>
              <video
                ref={videoRef}
                playsInline
                muted
                className="w-full h-full object-cover -scale-x-100"
              />
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="w-56 h-72 rounded-full border-2 border-dashed border-[#F3D57A]/55" />
              </div>
              {!cameraReady && (
                <div className="absolute inset-0 bg-[#090B10]/70 flex items-center justify-center text-sm text-[#F3D57A]">
                  Đang mở camera...
                </div>
              )}
            </>
          )}
        </div>

        <div className="px-5 py-5 pb-safe bg-[#0E121B] space-y-3 border-t border-[#D4AF37]/15">
          <p className="text-xs text-slate-400 text-center">
            Chụp ảnh trực tiếp từ camera để xác nhận có mặt
          </p>

          {!capturedPhoto ? (
            <div className="flex items-center justify-center gap-6 pt-1">
              <button
                type="button"
                onClick={handleClose}
                className="px-5 py-3 rounded-2xl bg-white/10 text-slate-200 text-sm font-medium cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleCapture}
                disabled={!cameraReady || Boolean(cameraError)}
                className="w-16 h-16 rounded-full gold-btn p-1 flex items-center justify-center active:scale-95 disabled:opacity-40 transition cursor-pointer"
                aria-label="Chụp ảnh"
              >
                <span className="w-full h-full rounded-full border-2 border-[#0B0D12] flex items-center justify-center">
                  <Camera className="w-6 h-6" />
                </span>
              </button>
              <div className="w-[62px]" />
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleRetake}
                disabled={submitting}
                className="flex-1 inline-flex items-center justify-center gap-2 py-3.5 rounded-2xl bg-white/10 text-slate-200 text-sm font-medium cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Chụp lại
              </button>
              <button
                type="button"
                onClick={() => onConfirm(capturedPhoto)}
                disabled={submitting}
                className={`flex-1 inline-flex items-center justify-center gap-2 py-3.5 rounded-2xl text-sm font-bold disabled:opacity-60 cursor-pointer ${
                  isCheckIn
                    ? 'gold-btn'
                    : 'bg-gradient-to-r from-rose-600 to-rose-700 text-white shadow-lg'
                }`}
              >
                <Check className="w-4 h-4" />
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
    </div>
  );
}
