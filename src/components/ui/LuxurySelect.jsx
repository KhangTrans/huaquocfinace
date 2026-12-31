import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';

export default function LuxurySelect({
  value,
  onChange,
  options = [],
  placeholder = 'Chọn...',
  className = '',
}) {
  const [open, setOpen] = useState(false);
  const [menuRect, setMenuRect] = useState(null);
  const containerRef = useRef(null);
  const menuRef = useRef(null);

  const selected = options.find((opt) => String(opt.value) === String(value));

  const updatePosition = useCallback(() => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    setMenuRect({
      top: rect.bottom + 6,
      left: rect.left,
      width: rect.width,
    });
  }, []);

  useEffect(() => {
    if (!open) return;
    updatePosition();

    const handleClickOutside = (e) => {
      const inTrigger = containerRef.current && containerRef.current.contains(e.target);
      const inMenu = menuRef.current && menuRef.current.contains(e.target);
      if (!inTrigger && !inMenu) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open, updatePosition]);

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`w-full px-3.5 py-2.5 rounded-xl luxury-input flex items-center justify-between gap-2 text-left cursor-pointer ${
          open ? 'border-[#B8860B] ring-2 ring-[#D4AF37]/25' : ''
        }`}
      >
        <span className={`truncate ${selected ? 'text-[#24190A] font-medium' : 'text-[#8B7355]'}`}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-[#78350F] shrink-0 transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open &&
        menuRect &&
        createPortal(
          <div
            ref={menuRef}
            style={{
              position: 'fixed',
              top: menuRect.top,
              left: menuRect.left,
              width: menuRect.width,
            }}
            className="z-[80] rounded-2xl bg-[#FFFDF7]/98 backdrop-blur-md border border-[#B8860B]/40 shadow-[0_18px_44px_-10px_rgba(92,62,12,0.32)] overflow-hidden animate-modal-pop"
          >
            <div className="max-h-60 overflow-y-auto p-1.5 space-y-0.5">
              {options.length === 0 ? (
                <div className="px-3 py-3 text-xs text-[#786144] text-center">
                  Không có lựa chọn
                </div>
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
                          ? 'bg-[#D4AF37]/25 text-[#78350F] font-semibold'
                          : 'text-[#24190A] hover:bg-[#D4AF37]/12'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate">{opt.label}</div>
                        {opt.sublabel && (
                          <div className="text-[11px] text-[#5C462C] truncate">{opt.sublabel}</div>
                        )}
                      </div>
                      {isSelected && <Check className="w-4 h-4 text-[#78350F] shrink-0" />}
                    </button>
                  );
                })
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
