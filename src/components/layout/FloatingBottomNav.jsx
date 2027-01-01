export default function FloatingBottomNav({ items, activeId, onChange }) {
  const count = items.length;

  return (
    <div
      className="sm:hidden fixed bottom-0 inset-x-0 z-30 pointer-events-none px-3 pt-1"
      style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom, 0px))' }}
    >
      <nav
        aria-label="Điều hướng chính"
        className="pointer-events-auto max-w-md mx-auto grid gap-0.5 p-1.5 rounded-[26px] bg-[#21150C]/88 backdrop-blur-2xl border border-[#D4AF37]/30 shadow-[0_18px_42px_-8px_rgba(4,2,0,0.85),inset_0_1px_0_rgba(255,236,188,0.18)]"
        style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
      >
        {items.map((item) => {
          const Icon = item.icon;
          const active = item.id === activeId;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChange(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-[20px] transition-all duration-200 active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F3D57A] ${
                active
                  ? 'bg-gradient-to-b from-[#E6C667]/25 to-[#D4AF37]/10 text-[#F3D57A] border border-[#F3D57A]/35 shadow-[0_6px_16px_-6px_rgba(212,175,55,0.45),inset_0_1px_0_rgba(255,244,210,0.22)] font-semibold'
                  : 'text-[#C2B094] hover:text-[#FAF4E6] hover:bg-white/[0.04] border border-transparent'
              }`}
            >
              {active && (
                <span className="absolute -top-0.5 left-1/2 -translate-x-1/2 w-5 h-[3px] rounded-full bg-[#F3D57A] shadow-[0_0_8px_rgba(243,213,122,0.85)]" />
              )}
              <Icon
                className={`w-[18px] h-[18px] transition-transform duration-200 ${
                  active ? 'stroke-[2.25] -translate-y-[1px]' : 'stroke-[1.75]'
                }`}
              />
              <span className="text-[10px] leading-none truncate max-w-full tracking-tight">
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
