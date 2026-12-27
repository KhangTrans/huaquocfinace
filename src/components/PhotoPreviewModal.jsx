import { X } from 'lucide-react';

export default function PhotoPreviewModal({ photo, title, subtitle, onClose }) {
  if (!photo) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 animate-backdrop"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-[#11151F] border border-[#D4AF37]/30 rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden animate-modal-pop"
      >
        <div className="px-4 py-3.5 border-b border-[#D4AF37]/15 flex items-center justify-between">
          <div>
            <h3 className="font-semibold text-sm text-[#F3D57A]">{title}</h3>
            {subtitle && <p className="text-xs text-slate-400">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="bg-black flex items-center justify-center">
          <img src={photo} alt={title} className="max-h-[75vh] w-auto object-contain" />
        </div>
      </div>
    </div>
  );
}
