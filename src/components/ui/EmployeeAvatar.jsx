import { resolveMediaUrl } from '@/services/api';

function getInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const SIZE_MAP = {
  sm: 'w-9 h-9 text-xs rounded-xl',
  md: 'w-11 h-11 text-sm rounded-xl',
  lg: 'w-16 h-16 text-lg rounded-2xl',
  xl: 'w-20 h-20 text-xl rounded-2xl',
};

export default function EmployeeAvatar({
  src,
  name = '',
  size = 'md',
  online = false,
  className = '',
}) {
  const sizeClass = SIZE_MAP[size] || SIZE_MAP.md;
  const resolved = src ? resolveMediaUrl(src) : '';

  return (
    <div className={`relative inline-flex shrink-0 ${className}`}>
      {resolved ? (
        <img
          src={resolved}
          alt={name || 'Ảnh đại diện'}
          className={`${sizeClass} object-cover border border-white/15 bg-[#0E121B]`}
        />
      ) : (
        <div
          aria-label={name || 'Ảnh đại diện'}
          className={`${sizeClass} bg-[#1A2030] border border-[#D4AF37]/30 text-[#E6C667] font-bold flex items-center justify-center select-none`}
        >
          {getInitials(name)}
        </div>
      )}

      {online && (
        <span
          title="Đang trong ca làm"
          className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-400 border-2 border-[#121620]"
        />
      )}
    </div>
  );
}
