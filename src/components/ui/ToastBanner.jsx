import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';

export default function ToastBanner({ toast, onClose, duration = 5000 }) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const toastText = toast?.text || '';
  const toastType = toast?.type || 'success';
  const toastId = toast?.id ?? '';

  useEffect(() => {
    if (!toastText) return;
    const timer = setTimeout(() => onCloseRef.current?.(), duration);
    return () => clearTimeout(timer);
  }, [toastText, toastType, toastId, duration]);

  if (!toastText) return null;

  const isError = toastType === 'error';

  return createPortal(
    <div className="fixed top-4 right-4 left-4 sm:left-auto sm:w-[390px] z-[120] pointer-events-none">
      <div
        role={isError ? 'alert' : 'status'}
        className={`pointer-events-auto relative overflow-hidden rounded-2xl px-4 py-3.5 border backdrop-blur-xl flex items-start gap-2.5 text-xs sm:text-sm animate-modal-pop shadow-[0_18px_42px_-8px_rgba(4,2,0,0.82),inset_0_1px_0_rgba(255,255,255,0.12)] ${
          isError
            ? 'bg-[#2B1217]/95 border-rose-400/45 text-rose-100'
            : 'bg-[#14251C]/95 border-emerald-400/45 text-emerald-100'
        }`}
      >
        {isError ? (
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
        ) : (
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
        )}
        <p className="flex-1 leading-relaxed font-medium">{toast.text}</p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng thông báo"
          className="p-1 rounded-lg text-white/60 hover:text-white hover:bg-white/10 transition cursor-pointer shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>,
    document.body
  );
}
