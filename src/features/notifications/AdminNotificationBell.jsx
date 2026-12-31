import { useEffect, useRef, useState } from 'react';
import { Bell, LogIn, LogOut, CheckCheck, Radio } from 'lucide-react';
import { API_BASE, resolveMediaUrl } from '@/services/api';
import { formatDateTimeVN, formatMinutes, formatVND } from '@/utils/formatters';

function playSoftChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(784, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1046.5, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.29);
  } catch {
    // Trình duyệt có thể chặn autoplay trước khi người dùng tương tác
  }
}

export default function AdminNotificationBell({ onAttendanceEvent, onPreviewPhoto }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [streamState, setStreamState] = useState({ connected: false, mode: 'memory' });
  const containerRef = useRef(null);
  const onEventRef = useRef(onAttendanceEvent);

  useEffect(() => {
    onEventRef.current = onAttendanceEvent;
  }, [onAttendanceEvent]);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) return;

    const url = `${API_BASE}/notifications/stream?token=${encodeURIComponent(token)}`;
    const es = new EventSource(url);

    es.addEventListener('init', (e) => {
      try {
        const data = JSON.parse(e.data);
        setItems(Array.isArray(data.notifications) ? data.notifications : []);
        setStreamState({
          connected: true,
          mode: data.redis?.mode || 'memory',
        });
      } catch {
        // ignore
      }
    });

    es.addEventListener('attendance', (e) => {
      try {
        const evt = JSON.parse(e.data);
        setItems((prev) => [evt, ...prev.filter((i) => i.id !== evt.id)].slice(0, 30));
        setUnreadCount((c) => c + 1);
        playSoftChime();
        onEventRef.current?.(evt);
      } catch {
        // ignore
      }
    });

    es.onerror = () => {
      setStreamState((prev) => ({ ...prev, connected: false }));
    };

    return () => {
      es.close();
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onClickOutside);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onClickOutside);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  function handleToggle() {
    setOpen((prev) => {
      const next = !prev;
      if (next) setUnreadCount(0);
      return next;
    });
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={handleToggle}
        aria-label="Thông báo chấm công realtime"
        className="relative inline-flex items-center justify-center w-9 h-9 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 text-slate-200 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
      >
        <Bell className="w-4 h-4 text-[#E6C667]" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-500 text-[#0B0E14] text-[10px] font-bold flex items-center justify-center tabular-nums">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-[320px] sm:w-[360px] rounded-2xl bg-[#121620] border border-white/12 shadow-2xl overflow-hidden z-40 animate-modal-pop">
          <div className="px-4 py-3 border-b border-white/[0.08] flex items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-bold text-[#F4F4F5]">Thông báo chấm công</h3>
              <div className="flex items-center gap-1.5 text-[11px] text-slate-400 mt-0.5">
                <Radio
                  className={`w-3 h-3 ${
                    streamState.connected ? 'text-emerald-400' : 'text-slate-500'
                  }`}
                />
                <span>
                  {streamState.connected
                    ? streamState.mode === 'redis'
                      ? 'Redis Realtime đang kết nối'
                      : 'Realtime đang kết nối'
                    : 'Đang kết nối lại...'}
                </span>
              </div>
            </div>
            {items.length > 0 && (
              <button
                type="button"
                onClick={() => setUnreadCount(0)}
                className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-[#E6C667] cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                Đã xem
              </button>
            )}
          </div>

          <div className="max-h-[380px] overflow-y-auto divide-y divide-white/[0.06]">
            {items.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                Chưa có thông báo Check-in / Check-out nào gần đây.
              </div>
            ) : (
              items.map((evt) => {
                const isCheckIn = evt.type === 'CHECK_IN';
                return (
                  <div
                    key={evt.id}
                    className="p-3.5 hover:bg-white/[0.03] transition flex items-start gap-3"
                  >
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                        isCheckIn
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : 'bg-[#D4AF37]/15 text-[#E6C667]'
                      }`}
                    >
                      {isCheckIn ? (
                        <LogIn className="w-4 h-4" />
                      ) : (
                        <LogOut className="w-4 h-4" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-[#F4F4F5] leading-snug">
                        {evt.employeeName}{' '}
                        <span
                          className={
                            isCheckIn ? 'text-emerald-400 font-medium' : 'text-[#E6C667] font-medium'
                          }
                        >
                          {isCheckIn ? 'vừa Check-in' : 'vừa Check-out'}
                        </span>
                      </p>
                      {!isCheckIn && evt.durationMinutes !== undefined && (
                        <p className="text-[11px] text-slate-300 mt-0.5 tabular-nums">
                          {formatMinutes(evt.durationMinutes)} •{' '}
                          <span className="text-emerald-400 font-semibold">
                            +{formatVND(evt.earnedAmount)}
                          </span>
                        </p>
                      )}
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {formatDateTimeVN(evt.timestamp || evt.createdAt)}
                      </p>
                    </div>

                    {evt.photo && (
                      <button
                        type="button"
                        onClick={() =>
                          onPreviewPhoto?.({
                            photo: resolveMediaUrl(evt.photo),
                            title: `${evt.employeeName} — ${isCheckIn ? 'Check-in' : 'Check-out'}`,
                            subtitle: formatDateTimeVN(evt.timestamp || evt.createdAt),
                          })
                        }
                        className="w-10 h-10 rounded-lg overflow-hidden border border-white/15 hover:border-[#D4AF37] shrink-0 cursor-pointer"
                      >
                        <img
                          src={resolveMediaUrl(evt.photo)}
                          alt="Selfie chấm công"
                          className="w-full h-full object-cover"
                        />
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
