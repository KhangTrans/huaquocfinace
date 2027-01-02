import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  Plus,
  Radio,
  Trash2,
  X,
} from 'lucide-react';
import api, { cachedGet } from '@/services/api';
import { getWeekRangeVN, todayVN } from '@/utils/formatters';
import {
  ConfirmModal,
  EmployeeAvatar,
  LuxuryLoader,
  LuxurySelect,
  ToastBanner,
  TopLoadingBar,
} from '@/components/ui';

const DAY_LABELS = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật'];

const SHIFT_PRESETS = [
  { name: 'Ca sáng', startTime: '08:00', endTime: '12:00' },
  { name: 'Ca chiều', startTime: '13:00', endTime: '17:00' },
  { name: 'Ca tối', startTime: '18:00', endTime: '22:00' },
  { name: 'Ca đêm', startTime: '22:00', endTime: '02:00' },
];

function addDaysYMD(ymd, delta) {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(
    dt.getUTCDate()
  ).padStart(2, '0')}`;
}

function formatShortDate(ymd) {
  const [, m, d] = ymd.split('-');
  return `${d}/${m}`;
}

export default function LiveShiftsPanel({ isManager = false, employees = [] }) {
  const today = todayVN();
  const [anchorDate, setAnchorDate] = useState(today);
  const [filterEmpId, setFilterEmpId] = useState('');
  const [shifts, setShifts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState(null);

  // Modal xếp / sửa ca (Manager)
  const [modalOpen, setModalOpen] = useState(false);
  const [editingShift, setEditingShift] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [form, setForm] = useState({
    employeeId: '',
    workDate: today,
    shiftName: 'Ca tối',
    startTime: '18:00',
    endTime: '22:00',
    note: '',
  });

  const weekRange = useMemo(() => getWeekRangeVN(anchorDate), [anchorDate]);
  const weekDays = useMemo(
    () =>
      DAY_LABELS.map((dayName, idx) => {
        const ymd = addDaysYMD(weekRange.start, idx);
        return { dayName, ymd, shortDate: formatShortDate(ymd), isToday: ymd === today };
      }),
    [weekRange.start, today]
  );

  // Ưu tiên danh sách nhân viên có role LIVE_STAFF; nếu chưa có thì vẫn cho chọn tất cả nhân viên
  const liveEmployees = useMemo(() => {
    const onlyLive = employees.filter((e) => e.role === 'LIVE_STAFF');
    return onlyLive.length > 0 ? onlyLive : employees;
  }, [employees]);

  const loadShifts = useCallback(
    async (force = false) => {
      setRefreshing(true);
      try {
        const params = {
          from: weekRange.start,
          to: weekRange.end,
          ...(isManager && filterEmpId ? { employeeId: filterEmpId } : {}),
        };
        const res = await cachedGet('/live-shifts', { params, ttlMs: 30_000, force });
        setShifts(res.data.shifts || []);
      } catch (err) {
        setToast({
          type: 'error',
          text: err.response?.data?.message || 'Không thể tải lịch ca Live',
        });
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [weekRange.start, weekRange.end, isManager, filterEmpId]
  );

  useEffect(() => {
    loadShifts();
  }, [loadShifts]);

  const shiftsByDay = useMemo(() => {
    const map = {};
    for (const d of weekDays) map[d.ymd] = [];
    for (const s of shifts) {
      if (!map[s.workDate]) map[s.workDate] = [];
      map[s.workDate].push(s);
    }
    return map;
  }, [shifts, weekDays]);

  function openCreateModal(presetDate = today) {
    setEditingShift(null);
    setForm({
      employeeId: filterEmpId || liveEmployees[0]?.id || '',
      workDate: presetDate,
      shiftName: 'Ca tối',
      startTime: '18:00',
      endTime: '22:00',
      note: '',
    });
    setModalOpen(true);
  }

  function openEditModal(shift) {
    setEditingShift(shift);
    setForm({
      employeeId: shift.employeeId,
      workDate: shift.workDate,
      shiftName: shift.shiftName || '',
      startTime: shift.startTime,
      endTime: shift.endTime,
      note: shift.note || '',
    });
    setModalOpen(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.employeeId) {
      setToast({ type: 'error', text: 'Vui lòng chọn nhân viên Live' });
      return;
    }
    setSaving(true);
    try {
      if (editingShift) {
        await api.patch(`/live-shifts/${editingShift.id}`, form);
        setToast({ type: 'success', text: 'Đã cập nhật lịch ca Live' });
      } else {
        await api.post('/live-shifts', form);
        setToast({ type: 'success', text: 'Đã xếp ca Live thành công' });
      }
      setModalOpen(false);
      setEditingShift(null);
      await loadShifts(true);
    } catch (err) {
      setToast({
        type: 'error',
        text: err.response?.data?.message || 'Lưu lịch ca thất bại',
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/live-shifts/${deleteTarget.id}`);
      setToast({ type: 'success', text: 'Đã xóa lịch ca Live' });
      setDeleteTarget(null);
      await loadShifts(true);
    } catch (err) {
      setToast({
        type: 'error',
        text: err.response?.data?.message || 'Không thể xóa lịch ca',
      });
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-4 animate-fade-up">
      <TopLoadingBar active={refreshing && !loading} label="Đang tải lịch ca Live..." />

      {/* Header & Thanh điều khiển tuần */}
      <section className="luxury-card rounded-3xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-fuchsia-500/15 border border-fuchsia-400/35 flex items-center justify-center shrink-0">
              <Radio className="w-4 h-4 text-fuchsia-300" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-[#FAF4E6] truncate">
                {isManager ? 'Xếp ca nhân viên Live' : 'Lịch ca Live của tôi'}
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                Tuần {formatShortDate(weekRange.start)} → {formatShortDate(weekRange.end)} •{' '}
                <strong className="text-[#F3D57A]">{shifts.length} ca</strong>
              </p>
            </div>
          </div>

          {isManager && (
            <button
              type="button"
              onClick={() => openCreateModal(today)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl gold-btn text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Xếp ca mới
            </button>
          )}
        </div>

        {/* Điều hướng tuần + lọc nhân viên */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          <div className="flex items-center gap-1.5 flex-1">
            <button
              type="button"
              onClick={() => setAnchorDate((d) => addDaysYMD(d, -7))}
              className="p-2 rounded-xl bg-[#090B10] hover:bg-white/10 border border-white/10 text-slate-300 cursor-pointer shrink-0"
              title="Tuần trước"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div className="flex-1 min-w-0 px-3 py-2 rounded-xl luxury-input text-xs font-semibold text-center tabular-nums truncate">
              <Calendar className="w-3.5 h-3.5 inline-block mr-1.5 text-[#E6C667] -mt-0.5" />
              {weekRange.start} → {weekRange.end}
            </div>

            <button
              type="button"
              onClick={() => setAnchorDate((d) => addDaysYMD(d, 7))}
              className="p-2 rounded-xl bg-[#090B10] hover:bg-white/10 border border-white/10 text-slate-300 cursor-pointer shrink-0"
              title="Tuần sau"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setAnchorDate(today)}
              className={`px-2.5 py-2 rounded-xl text-xs font-semibold border whitespace-nowrap shrink-0 cursor-pointer ${
                weekRange.start === getWeekRangeVN(today).start
                  ? 'bg-[#D4AF37]/20 text-[#F3D57A] border-[#D4AF37]/45'
                  : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
              }`}
            >
              Tuần này
            </button>
          </div>

          {isManager && (
            <div className="sm:w-52">
              <LuxurySelect
                value={filterEmpId}
                onChange={setFilterEmpId}
                placeholder="Tất cả NV Live"
                options={[
                  { value: '', label: 'Tất cả nhân viên' },
                  ...liveEmployees.map((e) => ({
                    value: e.id,
                    label: e.fullName,
                    sublabel: e.role === 'LIVE_STAFF' ? 'Nhân viên Live' : `@${e.username}`,
                  })),
                ]}
              />
            </div>
          )}
        </div>
      </section>

      {/* Danh sách lịch ca theo từng ngày trong tuần (T2 -> CN) */}
      {loading ? (
        <LuxuryLoader subtext="Đang tải lịch ca Live" />
      ) : (
        <div className="space-y-2.5">
          {weekDays.map((day) => {
            const dayShifts = shiftsByDay[day.ymd] || [];
            return (
              <div
                key={day.ymd}
                className={`luxury-card rounded-2xl p-3.5 space-y-2.5 ${
                  day.isToday ? 'border-[#E6C667]/55' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-xs font-bold ${
                        day.isToday ? 'text-[#F3D57A]' : 'text-[#FAF4E6]'
                      }`}
                    >
                      {day.dayName}
                    </span>
                    <span className="text-[11px] text-slate-400 tabular-nums">
                      {day.shortDate}
                    </span>
                    {day.isToday && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#D4AF37]/20 text-[#F3D57A] border border-[#D4AF37]/40">
                        Hôm nay
                      </span>
                    )}
                  </div>

                  {isManager && (
                    <button
                      type="button"
                      onClick={() => openCreateModal(day.ymd)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/12 border border-white/10 text-[11px] font-semibold text-[#F3D57A] cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      Thêm ca
                    </button>
                  )}
                </div>

                {dayShifts.length === 0 ? (
                  <p className="text-xs text-slate-500 italic px-1">Chưa có ca trực</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {dayShifts.map((shift) => (
                      <div
                        key={shift.id}
                        className="rounded-xl bg-[#090B10]/70 border border-white/[0.08] p-3 flex items-start justify-between gap-2.5"
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          {isManager && (
                            <EmployeeAvatar
                              src={shift.employee?.avatar}
                              name={shift.employee?.fullName || ''}
                              size="sm"
                            />
                          )}
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {isManager && (
                                <span className="font-bold text-xs text-[#FAF4E6] truncate">
                                  {shift.employee?.fullName}
                                </span>
                              )}
                              {shift.shiftName && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-fuchsia-500/15 text-fuchsia-300 border border-fuchsia-400/35">
                                  {shift.shiftName}
                                </span>
                              )}
                            </div>
                            <div className="inline-flex items-center gap-1 text-xs font-semibold text-[#F3D57A] tabular-nums">
                              <Clock className="w-3.5 h-3.5" />
                              {shift.startTime} – {shift.endTime}
                            </div>
                            {shift.note && (
                              <p className="text-[11px] text-slate-400 line-clamp-2">
                                {shift.note}
                              </p>
                            )}
                          </div>
                        </div>

                        {isManager && (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => openEditModal(shift)}
                              title="Sửa ca"
                              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/12 text-slate-300 cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(shift)}
                              title="Xóa ca"
                              className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/22 text-rose-300 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal xếp / sửa ca Live */}
      {isManager &&
        modalOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-backdrop"
            onClick={() => {
              if (!saving) setModalOpen(false);
            }}
          >
            <form
              role="dialog"
              aria-modal="true"
              onSubmit={handleSubmit}
              onClick={(e) => e.stopPropagation()}
              className="app-light-surface w-full max-w-md rounded-3xl border border-[#D4AF37]/35 shadow-2xl overflow-hidden animate-modal-pop"
            >
              <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-sm text-[#F3D57A]">
                    {editingShift ? 'Cập nhật lịch ca Live' : 'Xếp ca cho nhân viên Live'}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Chọn nhân viên, ngày và khung giờ phát live
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/12 text-slate-300 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-3.5">
                <div>
                  <label className="text-xs text-slate-300">Nhân viên Live *</label>
                  <LuxurySelect
                    className="mt-1"
                    value={form.employeeId}
                    onChange={(val) => setForm({ ...form, employeeId: val })}
                    placeholder="-- Chọn nhân viên --"
                    options={liveEmployees.map((e) => ({
                      value: e.id,
                      label: e.fullName,
                      sublabel: e.role === 'LIVE_STAFF' ? 'Nhân viên Live' : `@${e.username}`,
                    }))}
                  />
                </div>

                <div>
                  <label className="text-xs text-slate-300">Ngày trực *</label>
                  <input
                    type="date"
                    required
                    value={form.workDate}
                    onChange={(e) => setForm({ ...form, workDate: e.target.value })}
                    className="w-full mt-1 px-3.5 py-2.5 rounded-xl luxury-input text-sm"
                  />
                </div>

                {/* Chọn mẫu ca nhanh */}
                <div className="space-y-1.5">
                  <label className="text-xs text-slate-300">Chọn nhanh khung ca</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {SHIFT_PRESETS.map((p) => {
                      const active =
                        form.startTime === p.startTime && form.endTime === p.endTime;
                      return (
                        <button
                          key={p.name}
                          type="button"
                          onClick={() =>
                            setForm({
                              ...form,
                              shiftName: p.name,
                              startTime: p.startTime,
                              endTime: p.endTime,
                            })
                          }
                          className={`px-2.5 py-2 rounded-xl border text-left text-xs transition cursor-pointer ${
                            active
                              ? 'bg-[#D4AF37]/20 border-[#D4AF37]/50 text-[#F3D57A] font-semibold'
                              : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          <div>{p.name}</div>
                          <div className="text-[10px] text-slate-400 tabular-nums">
                            {p.startTime} – {p.endTime}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-xs text-slate-300">Giờ bắt đầu *</label>
                    <input
                      type="time"
                      required
                      value={form.startTime}
                      onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                      className="w-full mt-1 px-3 py-2 rounded-xl luxury-input text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-300">Giờ kết thúc *</label>
                    <input
                      type="time"
                      required
                      value={form.endTime}
                      onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                      className="w-full mt-1 px-3 py-2 rounded-xl luxury-input text-sm tabular-nums"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-xs text-slate-300">Tên ca</label>
                    <input
                      placeholder="VD: Ca tối live TikTok"
                      value={form.shiftName}
                      onChange={(e) => setForm({ ...form, shiftName: e.target.value })}
                      className="w-full mt-1 px-3 py-2 rounded-xl luxury-input text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-300">Ghi chú</label>
                    <input
                      placeholder="Ghi chú thêm (nếu có)"
                      value={form.note}
                      onChange={(e) => setForm({ ...form, note: e.target.value })}
                      className="w-full mt-1 px-3 py-2 rounded-xl luxury-input text-xs"
                    />
                  </div>
                </div>
              </div>

              <div className="px-5 py-3.5 border-t border-white/10 flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  disabled={saving}
                  className="flex-1 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-300 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-[1.3] py-2.5 rounded-xl gold-btn text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  {saving ? (
                    <LuxuryLoader compact text="Đang lưu" />
                  ) : editingShift ? (
                    'Cập nhật ca'
                  ) : (
                    'Lưu lịch ca'
                  )}
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Xóa lịch ca Live này?"
        description={
          deleteTarget
            ? `Nhân viên: ${deleteTarget.employee?.fullName || ''}\nNgày ${deleteTarget.workDate} (${deleteTarget.startTime} – ${deleteTarget.endTime})`
            : ''
        }
        confirmLabel="Xóa ca"
        variant="danger"
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      <ToastBanner toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
