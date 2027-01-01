import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

export default function PhotoPreviewModal({ photo, title, subtitle, onClose }) {
  if (!photo) return null;

  return createPortal(
    <div
      onClick={onClose}
      className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-backdrop"
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="bg-[#0D1119] border border-white/10 rounded-3xl shadow-[0_24px_80px_rgba(0,0,0,0.75)] max-w-lg w-full overflow-hidden animate-modal-pop"
      >
        <div className="px-5 py-3.5 border-b border-white/[0.08] bg-[#111622] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-bold text-sm text-[#F3D57A] truncate">{title}</h3>
            {subtitle && <p className="text-xs text-slate-400 truncate mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/[0.08] hover:bg-white/[0.15] border border-white/10 flex items-center justify-center text-slate-300 hover:text-white transition cursor-pointer shrink-0"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="bg-black flex items-center justify-center p-2">
          <img
            src={photo}
            alt={title}
            className="max-h-[75dvh] w-auto rounded-xl object-contain"
          />
        </div>
      </div>
    </div>,
    document.body
  );
}
