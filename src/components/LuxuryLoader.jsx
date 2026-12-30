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
    <div className="flex flex-col items-center justify-center gap-4 text-center select-none">
      {/* Vòng xoay vàng kim đôi sang trọng */}
      <div className="relative flex items-center justify-center">
        <div
          className={`${
            fullScreen ? 'w-20 h-20' : 'w-14 h-14'
          } rounded-full border-[3px] border-[#D4AF37]/15 border-t-[#F9E498] border-r-[#D4AF37] animate-spin shadow-[0_0_24px_rgba(212,175,55,0.28)]`}
        />
        <div
          className={`absolute ${
            fullScreen ? 'w-14 h-14' : 'w-9 h-9'
          } rounded-full border-2 border-transparent border-b-[#D4AF37]/60 border-l-[#F3D57A]/40 animate-spin`}
          style={{ animationDirection: 'reverse', animationDuration: '1.35s' }}
        />
        {fullScreen ? (
          <img
            src="/logo.png"
            alt="Hứa Quốc"
            className="absolute w-9 h-9 rounded-lg object-cover border border-[#D4AF37]/45"
          />
        ) : (
          <div className="absolute w-2.5 h-2.5 rounded-full bg-gradient-to-tr from-[#D4AF37] to-[#F9E498] animate-pulse" />
        )}
      </div>

      {/* Chữ Hứa Quốc đang tải ..... */}
      <div className="space-y-1">
        <div className="inline-flex items-baseline gap-1">
          <span
            className={`font-luxury font-bold gold-text tracking-wide ${
              fullScreen ? 'text-lg sm:text-xl' : 'text-sm sm:text-base'
            }`}
          >
            {text}
          </span>
          <span className="inline-flex items-center gap-0.5 ml-0.5" aria-hidden="true">
            <span
              className="w-1.5 h-1.5 rounded-full bg-[#F9E498] animate-bounce"
              style={{ animationDelay: '0ms', animationDuration: '1s' }}
            />
            <span
              className="w-1.5 h-1.5 rounded-full bg-[#D4AF37] animate-bounce"
              style={{ animationDelay: '160ms', animationDuration: '1s' }}
            />
            <span
              className="w-1.5 h-1.5 rounded-full bg-[#AA7C11] animate-bounce"
              style={{ animationDelay: '320ms', animationDuration: '1s' }}
            />
          </span>
        </div>
        {subtext && <p className="text-xs text-slate-400">{subtext}</p>}
      </div>
    </div>
  );

  if (fullScreen) {
    return (
      <div className="min-h-dvh bg-[#090B10] flex items-center justify-center p-6 relative overflow-hidden">
        <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-80 h-80 rounded-full bg-[#D4AF37]/10 blur-3xl" />
        <div className="relative z-10">{content}</div>
      </div>
    );
  }

  return (
    <div className="luxury-card rounded-2xl py-12 px-6 flex items-center justify-center">
      {content}
    </div>
  );
}
