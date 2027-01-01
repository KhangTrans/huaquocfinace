import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Clock, CheckCircle2, X, AlertCircle } from 'lucide-react';
import { formatDateTimeVN, formatMinutes, formatVND } from '@/utils/formatters';

function toVNDatetimeLocal(dateInput = new Date()) {
  const dt = new Date(dateInput);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(dt);
  const get = (type) => parts.find((p) => p.type === type)?.value || '00';
  const hour = get('hour') === '24' ? '00' : get('hour');
  return `${get('year')}-${get('month')}-${get('day')}T${hour}:${get('minute')}`;
}

function parseVNDatetimeLocalToISO(localVal) {
  if (!localVal) return null;
  // Luôn diễn giải theo múi giờ Việt Nam (+07:00)
  const dt = new Date(`${localVal}:00+07:00`);
  if (Number.isNaN(dt.getTime())) return null;
  return dt.toISOString();
}

export default function ManualCheckoutModal({
  session,
  employeeName,
  busy = false,
  onCancel,
  onConfirm,
}) {
  const [checkOutLocal, setCheckOutLocal] = useState('');
  const [note, setNote] = useState('Quản lý chốt check-out thủ công');

  useEffect(() => {
    if (!session) return;
    setCheckOutLocal(toVNDatetimeLocal(new Date()));
    setNote(session.note || 'Quản lý chốt check-out thủ công');
  }, [session]);

  useEffect(() => {
    if (!session) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !busy) onCancel?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [session, busy, onCancel]);

  const preview = useMemo(() => {
    if (!session || !checkOutLocal) return null;
    const iso = parseVNDatetimeLocalToISO(checkOutLocal);
    if (!iso) return { error: 'Thời gian Check-out không hợp lệ' };

    const checkInMs = new Date(session.checkInAt).getTime();
    const checkOutMs = new Date(iso).getTime();
    const diffMs = checkOutMs - checkInMs;
    if (diffMs < 0) {
      return { error: 'Giờ Check-out phải sau giờ vào ca' };
    }

    const durationMinutes = Math.floor(diffMs / 60000);
    const rate = Number(session.hourlyRateSnapshot) || 50000;
    const earnedAmount = Math.round((durationMinutes / 60) * rate);

    return {
      iso,
      durationMinutes,
      earnedAmount,
      rate,
      error: '',
    };
  }, [session, checkOutLocal]);

  if (!session) return null;

  const displayName = employeeName || session.employee?.fullName || 'Nhân viên';
  const workDate = session.workDate || toVNDatetimeLocal(session.checkInAt).slice(0, 10);

  function setQuickOffsetHours(hours) {
    const target = new Date(new Date(session.checkInAt).getTime() + hours * 3600 * 1000);
    setCheckOutLocal(toVNDatetimeLocal(target));
  }

  function setQuickClockTime(hhmm) {
    setCheckOutLocal(`${workDate}T${hhmm}`);
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!preview || preview.error || busy) return;
    onConfirm({
      sessionId: session.id,
      checkOutAt: preview.iso,
      note: note.trim() || 'Quản lý chốt check-out thủ công',
    });
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-backdrop"
      onClick={() => {
        if (!busy) onCancel?.();
      }}
    >
      <form
        role="dialog"
        aria-modal="true"
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-3xl bg-[#0D1119] border border-white/10 shadow-[0_24px_80px_rgba(0,0,0,0.75)] overflow-hidden animate-modal-pop"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/[0.08] bg-[#111622] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/35 flex items-center justify-center text-[#F3D57A] shrink-0">
              <Clock className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-sm text-[#F5F2EB] truncate">
                Chốt Check-out thủ công
              </h3>
              <p className="text-[11px] text-slate-400 truncate mt-0.5">
                {displayName} • Ngày {workDate}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="w-8 h-8 rounded-full bg-white/[0.07] hover:bg-white/[0.14] border border-white/10 flex items-center justify-center text-slate-300 hover:text-white transition cursor-pointer shrink-0"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {/* Thông tin giờ vào */}
          <div className="rounded-xl bg-white/[0.04] border border-white/[0.08] px-3.5 py-2.5 flex items-center justify-between text-xs">
            <span className="text-slate-400">Giờ Check-in</span>
            <span className="font-semibold text-emerald-300 tabular-nums">
              {formatDateTimeVN(session.checkInAt)}
            </span>
          </div>

          {/* Chọn giờ Check-out */}
          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-300">
              Chọn ngày & giờ Check-out (giờ Việt Nam)
            </label>
            <input
              type="datetime-local"
              value={checkOutLocal}
              onChange={(e) => setCheckOutLocal(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#090C12] border border-white/15 focus:border-[#D4AF37]/70 text-sm text-[#F5F2EB] outline-none [color-scheme:dark]"
            />

            {/* Nút chọn nhanh */}
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              <button
                type="button"
                onClick={() => setCheckOutLocal(toVNDatetimeLocal(new Date()))}
                className="px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-[11px] font-medium text-slate-200 transition cursor-pointer"
              >
                Hiện tại
              </button>
              <button
                type="button"
                onClick={() => setQuickOffsetHours(4)}
                className="px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-[11px] font-medium text-slate-200 transition cursor-pointer"
              >
                +4 giờ
              </button>
              <button
                type="button"
                onClick={() => setQuickOffsetHours(8)}
                className="px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-[11px] font-medium text-slate-200 transition cursor-pointer"
              >
                +8 giờ
              </button>
              {['17:00', '18:00', '22:00'].map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setQuickClockTime(t)}
                  className="px-2.5 py-1 rounded-lg bg-[#D4AF37]/10 hover:bg-[#D4AF37]/20 border border-[#D4AF37]/25 text-[11px] font-medium text-[#F3D57A] transition cursor-pointer"
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {/* Ghi chú */}
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-300">Ghi chú</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="VD: Nhân viên quên bấm ra ca..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#090C12] border border-white/15 focus:border-[#D4AF37]/70 text-xs text-[#F5F2EB] placeholder:text-slate-500 outline-none"
            />
          </div>

          {/* Xem trước tổng giờ & lương */}
          {preview?.error ? (
            <div className="rounded-xl bg-rose-500/15 border border-rose-500/35 px-3.5 py-2.5 flex items-center gap-2 text-xs text-rose-200">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
              <span>{preview.error}</span>
            </div>
          ) : (
            preview && (
              <div className="rounded-xl bg-[#111622] border border-[#D4AF37]/25 p-3.5 grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-slate-400">Tổng thời gian làm</span>
                  <p className="text-sm font-bold text-[#F5F2EB] mt-0.5 tabular-nums">
                    {formatMinutes(preview.durationMinutes)}
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-slate-400">
                    Tiền công ({formatVND(preview.rate)}/h)
                  </span>
                  <p className="text-sm font-bold text-[#F3D57A] mt-0.5 tabular-nums">
                    {formatVND(preview.earnedAmount)}
                  </p>
                </div>
              </div>
            )
          )}
        </div>

        {/* Footer */}
        <div className="px-5 pt-3.5 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-white/[0.08] bg-[#111622] flex items-center gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="flex-1 py-2.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/12 text-slate-200 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
          >
            Hủy
          </button>
          <button
            type="submit"
            disabled={busy || Boolean(preview?.error)}
            className="flex-[1.35] inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-gradient-to-r from-[#E6C667] to-[#C49A2C] hover:brightness-105 text-[#0B0E14] text-xs font-bold shadow-lg transition cursor-pointer disabled:opacity-50"
          >
            <CheckCircle2 className="w-4 h-4" />
            {busy ? 'Đang lưu...' : 'Xác nhận Check-out'}
          </button>
        </div>
      </form>
    </div>,
    document.body
  );
}
