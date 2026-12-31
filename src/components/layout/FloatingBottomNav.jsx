export default function FloatingBottomNav({ items, activeId, onChange }) {
  const count = items.length;

  return (
    <div
      className="sm:hidden fixed bottom-0 inset-x-0 z-30 bg-[#FFFBF2]/92 backdrop-blur-md border-t border-[#B8860B]/25 shadow-[0_-4px_20px_rgba(120,82,16,0.12)]"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <nav
        aria-label="Điều hướng chính"
        className="max-w-lg mx-auto grid px-1 py-1.5"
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
              className={`relative flex flex-col items-center justify-center gap-1 py-1.5 px-0.5 rounded-xl transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] ${
                active
                  ? 'text-[#9A6708] bg-[#D4AF37]/20 font-semibold'
                  : 'text-[#786144] hover:text-[#2B1F0E]'
              }`}
            >
              <Icon className={`w-[18px] h-[18px] ${active ? 'stroke-[2.2]' : 'stroke-[1.8]'}`} />
              <span className="text-[10px] font-medium leading-none truncate max-w-full">
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
