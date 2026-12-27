export default function FloatingBottomNav({ items, activeId, onChange }) {
  const activeIndex = Math.max(
    0,
    items.findIndex((item) => item.id === activeId)
  );
  const count = items.length;

  return (
    <div className="sm:hidden fixed bottom-0 inset-x-0 z-30 pointer-events-none px-3.5 pb-3 pb-safe">
      <nav className="pointer-events-auto max-w-md mx-auto rounded-[28px] bg-[#101521]/92 backdrop-blur-2xl border border-[#D4AF37]/30 shadow-[0_16px_40px_-8px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(249,228,152,0.18)] p-1.5">
        <div className="relative grid" style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}>
          {/* Viên thuốc trượt mượt khi chuyển tab */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 bottom-0 left-0 rounded-[22px] bg-gradient-to-b from-[#F3D57A]/22 via-[#D4AF37]/14 to-[#AA7C11]/10 border border-[#D4AF37]/45 shadow-[0_0_20px_rgba(212,175,55,0.22)] transition-transform duration-350 ease-[cubic-bezier(0.34,1.45,0.64,1)]"
            style={{
              width: `${100 / count}%`,
              transform: `translateX(${activeIndex * 100}%)`,
            }}
          >
            <div className="mx-auto mt-0.5 w-7 h-0.5 rounded-full bg-gradient-to-r from-transparent via-[#F9E498] to-transparent" />
          </div>

          {items.map((item) => {
            const Icon = item.icon;
            const active = item.id === activeId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChange(item.id)}
                className={`relative z-10 flex flex-col items-center justify-center py-2.5 gap-1 rounded-[22px] text-[11px] font-medium transition-all duration-250 active:scale-90 cursor-pointer ${
                  active ? 'text-[#F9E498]' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon
                  className={`w-5 h-5 transition-all duration-300 ${
                    active
                      ? 'stroke-[2.3] scale-110 -translate-y-0.5 drop-shadow-[0_0_8px_rgba(243,213,122,0.55)]'
                      : 'scale-100'
                  }`}
                />
                <span
                  className={`transition-all duration-250 ${
                    active ? 'font-semibold tracking-tight' : 'opacity-80'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
