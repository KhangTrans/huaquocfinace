import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export default function LuxurySelect({
  value,
  onChange,
  options = [],
  placeholder = 'Chọn...',
  className = '',
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  const selected = options.find((opt) => String(opt.value) === String(value));

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`w-full px-3.5 py-2.5 rounded-xl luxury-input flex items-center justify-between gap-2 text-left cursor-pointer ${
          open ? 'border-[#D4AF37] ring-2 ring-[#D4AF37]/20' : ''
        }`}
      >
        <span className={`truncate ${selected ? 'text-[#F5F2EB]' : 'text-slate-400'}`}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-[#D4AF37] shrink-0 transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div className="absolute left-0 right-0 mt-1.5 z-40 rounded-2xl bg-[#121722] border border-[#D4AF37]/35 shadow-[0_20px_50px_-12px_rgba(0,0,0,0.9)] overflow-hidden animate-modal-pop">
          <div className="max-h-60 overflow-y-auto p-1.5 space-y-0.5">
            {options.length === 0 ? (
              <div className="px-3 py-3 text-xs text-slate-500 text-center">Không có lựa chọn</div>
            ) : (
              options.map((opt) => {
                const isSelected = String(opt.value) === String(value);
                return (
                  <button
                    key={String(opt.value)}
                    type="button"
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={`w-full px-3 py-2.5 rounded-xl flex items-center justify-between gap-2 text-left text-sm transition cursor-pointer ${
                      isSelected
                        ? 'bg-[#D4AF37]/18 text-[#F3D57A] font-semibold'
                        : 'text-slate-200 hover:bg-white/6'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate">{opt.label}</div>
                      {opt.sublabel && (
                        <div className="text-[11px] text-slate-400 truncate">{opt.sublabel}</div>
                      )}
                    </div>
                    {isSelected && <Check className="w-4 h-4 text-[#F3D57A] shrink-0" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
