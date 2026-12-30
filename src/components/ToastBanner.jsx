import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';

export default function ToastBanner({ toast, onClose }) {
  useEffect(() => {
    if (!toast?.text) return;
    const timer = setTimeout(() => onClose?.(), 5000);
    return () => clearTimeout(timer);
  }, [toast, onClose]);

  if (!toast?.text) return null;

  const isError = toast.type === 'error';

  return createPortal(
    <div className="fixed top-4 right-4 left-4 sm:left-auto sm:w-[400px] z-[70] pointer-events-none">
      <div
        role={isError ? 'alert' : 'status'}
        className={`pointer-events-auto rounded-xl px-4 py-3 border shadow-2xl backdrop-blur-md flex items-start gap-2.5 text-xs sm:text-sm animate-modal-pop ${
          isError
            ? 'bg-[#1F1218]/96 border-rose-500/45 text-rose-200'
            : 'bg-[#0F1C18]/96 border-emerald-500/40 text-emerald-200'
        }`}
      >
        {isError ? (
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
        ) : (
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
        )}
        <p className="flex-1 leading-relaxed">{toast.text}</p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng thông báo"
          className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>,
    document.body
  );
}
