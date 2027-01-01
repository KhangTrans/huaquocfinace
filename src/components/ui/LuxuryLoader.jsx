export function TopLoadingBar({ active = false, label = 'Đang tải dữ liệu...' }) {
  if (!active) return null;

  return (
    <div className="fixed top-0 left-0 right-0 z-[90] pointer-events-none">
      <div className="h-[3px] w-full bg-[#D4AF37]/15 overflow-hidden">
        <div className="h-full w-2/5 bg-gradient-to-r from-transparent via-[#F3D57A] to-transparent animate-loading-bar" />
      </div>
      <div className="flex justify-center mt-2">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#1C130C]/92 backdrop-blur-md border border-[#D4AF37]/35 shadow-lg text-[11px] font-semibold text-[#F3D57A]">
          <span className="w-3 h-3 rounded-full border-2 border-[#F3D57A]/25 border-t-[#F3D57A] animate-spin shrink-0" />
          <span>{label}</span>
        </div>
      </div>
    </div>
  );
}

export default function LuxuryLoader({
  fullScreen = false,
  compact = false,
  text = 'Hứa Quốc đang tải',
  subtext = '',
}) {
  if (compact) {
    return (
      <span className="inline-flex items-center justify-center gap-2">
        <span className="w-4 h-4 rounded-full border-2 border-current/25 border-t-current animate-spin shrink-0" />
        <span>{text}...</span>
      </span>
    );
  }

  const content = (
    <div className="flex flex-col items-center justify-center gap-3.5 text-center select-none">
      <div className="relative flex items-center justify-center">
        <div
          className={`${
            fullScreen ? 'w-14 h-14' : 'w-10 h-10'
          } rounded-full border-2 border-white/10 border-t-[#D4AF37] animate-spin`}
        />
        {fullScreen && (
          <img
            src="/logo.png"
            alt="Hứa Quốc Finance"
            className="absolute w-7 h-7 rounded-md object-cover"
          />
        )}
      </div>

      <div className="space-y-1">
        <p
          className={`font-semibold text-[#F4F4F5] tracking-tight ${
            fullScreen ? 'text-base' : 'text-sm'
          }`}
        >
          {text}...
        </p>
        {subtext && <p className="text-xs text-slate-400">{subtext}</p>}
      </div>
    </div>
  );

  if (fullScreen) {
    return (
      <div className="min-h-dvh app-bg flex items-center justify-center p-6">
        <div className="luxury-card rounded-2xl px-8 py-7">{content}</div>
      </div>
    );
  }

  return (
    <div className="luxury-card rounded-2xl py-12 px-6 flex items-center justify-center">
      {content}
    </div>
  );
}
