import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BarChart3,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileText,
  Gift,
  Landmark,
  Lock,
  Mail,
  Phone,
  QrCode,
  Receipt,
  Unlock,
  Wallet,
  X,
} from 'lucide-react';
import api, { cachedGet, resolveMediaUrl } from '@/services/api';
import {
  formatDateTimeVN,
  formatMinutes,
  formatPayoutBadge,
  formatPayoutCycleLabel,
  formatTimeVN,
  formatVND,
  getWeekRangeVN,
  todayVN,
} from '@/utils/formatters';
import { buildVietQRUrl, getBankLabel } from '@/utils/vietqr';
import {
  ConfirmModal,
  EmployeeAvatar,
  LuxuryLoader,
  PhotoPreviewModal,
  ToastBanner,
} from '@/components/ui';
import SalaryStatsPanel from '@/features/salary/SalaryStatsPanel';
import ManualCheckoutModal from '@/features/attendance/ManualCheckoutModal';

function compressAvatarFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc file ảnh'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('File không phải là ảnh hợp lệ'));
      img.onload = () => {
        const size = 480;
        const scale = Math.min(1, size / Math.max(img.width, img.height));
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export default function EmployeeDetailPage() {
  const { employeeId } = useParams();
  const navigate = useNavigate();

  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [subTab, setSubTab] = useState('stats'); // stats | attendance | notes | finance
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [previewPhoto, setPreviewPhoto] = useState(null);
  const [confirmState, setConfirmState] = useState(null);
  const [checkoutTarget, setCheckoutTarget] = useState(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [toast, setToast] = useState(null);

  // Modal thanh toán trực tiếp cho nhân viên này
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [payForm, setPayForm] = useState({
    payoutType: 'WEEKLY',
    payoutScope: 'ATTENDANCE_ONLY',
    date: todayVN(),
    month: todayVN().slice(0, 7),
    adjustment: 0,
    note: '',
  });
  const [payPreview, setPayPreview] = useState(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [copiedAcc, setCopiedAcc] = useState(false);

  const loadDetail = useCallback(
    async (force = false) => {
      try {
        const res = await cachedGet(`/employees/${employeeId}`, { ttlMs: 60_000, force });
        setDetail(res.data);
      } catch (err) {
        setToast({
          type: 'error',
          text: err.response?.data?.message || 'Không thể tải thông tin nhân viên',
        });
      } finally {
        setLoading(false);
      }
    },
    [employeeId]
  );

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const fetchPayPreview = useCallback(
    async (nextForm) => {
      setLoadingPreview(true);
      try {
        const res = await api.get('/payouts/preview', {
          params: {
            employeeId,
            payoutType: nextForm.payoutType,
            payoutScope: nextForm.payoutScope,
            date: nextForm.date,
            month: nextForm.month,
          },
        });
        setPayPreview(res.data);
      } catch (err) {
        setToast({
          type: 'error',
          text: err.response?.data?.message || 'Không thể tính phiếu lương',
        });
      } finally {
        setLoadingPreview(false);
      }
    },
    [employeeId]
  );

  function openDirectPayoutModal() {
    const initialForm = {
      payoutType: 'WEEKLY',
      payoutScope: 'ATTENDANCE_ONLY',
      date: todayVN(),
      month: todayVN().slice(0, 7),
      adjustment: 0,
      note: '',
    };
    setPayForm(initialForm);
    setPayPreview(null);
    setPayModalOpen(true);
    fetchPayPreview(initialForm);
  }

  function handleConfirmDirectPayout() {
    if (!payPreview) return;
    const finalPay = payPreview.finalAmount + (Number(payForm.adjustment) || 0);
    if (finalPay < 0) {
      setToast({ type: 'error', text: 'Tổng thực nhận sau điều chỉnh không được nhỏ hơn 0 ₫' });
      return;
    }
    const periodText =
      payPreview.periodStart === payPreview.periodEnd
        ? payPreview.periodStart
        : `${payPreview.periodStart} → ${payPreview.periodEnd}`;

    setConfirmState({
      title: `Xác nhận chi lương cho ${detail?.employee?.fullName || ''}?`,
      description: `Kỳ lương: ${periodText}\nSố tiền thực chi: ${formatVND(finalPay)}\n\nSau khi xác nhận, các ca làm và hoa hồng trong kỳ sẽ được đánh dấu Đã thanh toán.`,
      confirmLabel: 'Xác nhận chi lương',
      variant: 'primary',
      onConfirm: async () => {
        setActionBusy(true);
        try {
          const res = await api.post('/payouts', {
            employeeId,
            payoutType: payForm.payoutType,
            payoutScope: payForm.payoutScope,
            date: payForm.date,
            month: payForm.month,
            adjustment: payForm.adjustment,
            note: payForm.note,
          });
          const { payout, emailResult } = res.data;
          let mailNote = '';
          if (emailResult?.status === 'SENT') mailNote = ` • Đã gửi mail tới ${emailResult.to}`;
          else if (emailResult?.status === 'NO_EMAIL') mailNote = ' • (Nhân viên chưa có email)';
          else if (emailResult?.status === 'FAILED') mailNote = ` • (Gửi mail lỗi)`;

          setToast({
            type: 'success',
            text: `Đã thanh toán ${formatVND(payout.finalAmount)} cho ${payout.employee.fullName}${mailNote}`,
          });
          setConfirmState(null);
          setPayModalOpen(false);
          setPayPreview(null);
          await loadDetail(true);
        } catch (err) {
          setToast({ type: 'error', text: err.response?.data?.message || 'Thanh toán thất bại' });
        } finally {
          setActionBusy(false);
        }
      },
    });
  }

  useEffect(() => {
    if (!payModalOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !actionBusy && !confirmState) {
        setPayModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [payModalOpen, actionBusy, confirmState]);

  async function handleAvatarChange(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadingAvatar(true);
    try {
      const dataUrl = await compressAvatarFile(file);
      await api.patch(`/employees/${employeeId}`, { avatar: dataUrl });
      setToast({ type: 'success', text: 'Đã cập nhật ảnh đại diện nhân viên' });
      await loadDetail(true);
    } catch (err) {
      setToast({
        type: 'error',
        text: err.response?.data?.message || err.message || 'Cập nhật ảnh đại diện thất bại',
      });
    } finally {
      setUploadingAvatar(false);
    }
  }

  function handleToggleActive() {
    if (!detail?.employee) return;
    const emp = detail.employee;
    const nextActive = !emp.isActive;
    setConfirmState({
      title: nextActive ? `Mở khóa tài khoản ${emp.fullName}?` : `Khóa tài khoản ${emp.fullName}?`,
      description: nextActive
        ? `Nhân viên @${emp.username} sẽ có thể đăng nhập và chấm công trở lại.`
        : `Nhân viên @${emp.username} sẽ bị chặn đăng nhập ngay lập tức.`,
      confirmLabel: nextActive ? 'Mở khóa' : 'Khóa tài khoản',
      variant: nextActive ? 'primary' : 'danger',
      onConfirm: async () => {
        setActionBusy(true);
        try {
          await api.patch(`/employees/${emp.id}`, { isActive: nextActive });
          setToast({
            type: 'success',
            text: nextActive
              ? `Đã mở khóa tài khoản ${emp.fullName}`
              : `Đã khóa tài khoản ${emp.fullName}`,
          });
          setConfirmState(null);
          await loadDetail(true);
        } catch (err) {
          setToast({
            type: 'error',
            text: err.response?.data?.message || 'Cập nhật trạng thái thất bại',
          });
        } finally {
          setActionBusy(false);
        }
      },
    });
  }

  function handleManualCheckout(session) {
    setCheckoutTarget(session);
  }

  async function handleConfirmManualCheckout({ sessionId, checkOutAt, note }) {
    setActionBusy(true);
    try {
      await api.patch(`/attendance/${sessionId}`, { checkOutAt, note });
      setToast({ type: 'success', text: 'Đã chốt Check-out thủ công' });
      setCheckoutTarget(null);
      await loadDetail(true);
    } catch (err) {
      setToast({
        type: 'error',
        text: err.response?.data?.message || 'Chốt Check-out thất bại',
      });
    } finally {
      setActionBusy(false);
    }
  }

  if (loading) {
    return <LuxuryLoader fullScreen subtext="Đang tải hồ sơ chi tiết nhân viên" />;
  }

  if (!detail?.employee) {
    return (
      <div className="min-h-dvh app-bg text-[#F4F4F5] flex flex-col items-center justify-center p-6 gap-4">
        <p className="text-sm text-slate-400">Không tìm thấy thông tin nhân viên.</p>
        <button
          type="button"
          onClick={() => navigate('/manager/employees')}
          className="px-4 py-2 rounded-xl gold-btn text-xs font-semibold cursor-pointer"
        >
          Quay lại danh sách
        </button>
      </div>
    );
  }

  const { employee, metrics, recentSessions, recentCommissions, recentPayouts, recentCaseNotes } =
    detail;

  const subTabs = [
    { id: 'stats', label: 'Thống kê lương', icon: BarChart3 },
    { id: 'attendance', label: `Chấm công (${metrics.totalSessions})`, icon: Clock },
    { id: 'notes', label: `Hồ sơ (${metrics.caseNotesSummary.total})`, icon: FileText },
    { id: 'finance', label: `Hoa hồng & Lương`, icon: Wallet },
  ];

  return (
    <div className="min-h-dvh app-bg text-[#F4F4F5] pb-12">
      {/* Top Bar */}
      <header className="bg-[#0E121B]/80 backdrop-blur-md border-b border-white/12 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-3.5 sm:px-4 py-3 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => navigate('/manager/employees')}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 text-xs font-medium text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 text-[#E6C667] shrink-0" />
            <span className="sm:hidden">Quay lại</span>
            <span className="hidden sm:inline">Danh sách nhân viên</span>
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleActive}
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold border whitespace-nowrap shrink-0 cursor-pointer ${
                employee.isActive
                  ? 'bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border-rose-500/30'
                  : 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-500/30'
              }`}
            >
              {employee.isActive ? (
                <Lock className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Unlock className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{employee.isActive ? 'Khóa TK' : 'Mở khóa'}</span>
            </button>
            <button
              type="button"
              onClick={openDirectPayoutModal}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl gold-btn text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Wallet className="w-3.5 h-3.5 shrink-0" />
              <span>Thanh toán</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-3.5 sm:px-4 pt-5 space-y-5">
        {/* Profile Hero Card */}
        <section className="black-card rounded-2xl p-5 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            {/* Avatar + Change overlay */}
            <div className="relative self-start">
              <EmployeeAvatar
                src={employee.avatar}
                name={employee.fullName}
                size="xl"
                online={employee.isCheckedIn}
              />
              <label
                title="Đổi ảnh đại diện"
                className={`absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-lg bg-[#D4AF37] hover:bg-[#E2C15A] text-[#0B0E14] flex items-center justify-center shadow-md cursor-pointer ${
                  uploadingAvatar ? 'opacity-50 pointer-events-none' : ''
                }`}
              >
                <Camera className="w-3.5 h-3.5" />
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleAvatarChange}
                />
              </label>
            </div>

            <div className="flex-1 min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-bold text-[#F4F4F5] tracking-tight">
                  {employee.fullName}
                </h1>
                <span className="text-xs text-slate-400 font-mono">@{employee.username}</span>
                {employee.isCheckedIn && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    Đang trong ca
                  </span>
                )}
                {!employee.isActive && (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-500/15 text-rose-300 border border-rose-500/30">
                    Đã khóa
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-300">
                <span className="font-semibold text-[#E6C667] tabular-nums">
                  {formatVND(employee.hourlyRate)}/giờ
                </span>
                <span>
                  Chu kỳ: {formatPayoutCycleLabel(employee.defaultPayoutCycle)}
                </span>
                {employee.phone && (
                  <span className="inline-flex items-center gap-1 text-slate-300">
                    <Phone className="w-3.5 h-3.5 text-slate-400" />
                    {employee.phone}
                  </span>
                )}
                {employee.email && (
                  <span className="inline-flex items-center gap-1 text-slate-300">
                    <Mail className="w-3.5 h-3.5 text-slate-400" />
                    {employee.email}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 text-xs text-slate-400 pt-0.5">
                <Landmark className="w-3.5 h-3.5 text-[#E6C667] shrink-0" />
                {employee.bankAccountNumber ? (
                  <span>
                    {getBankLabel(employee.bankCode)} •{' '}
                    <span className="font-mono text-slate-200">{employee.bankAccountNumber}</span>
                    {employee.bankAccountName ? ` (${employee.bankAccountName})` : ''}
                  </span>
                ) : (
                  <span>Chưa cập nhật tài khoản ngân hàng nhận lương</span>
                )}
              </div>
            </div>
          </div>

          {/* 4-Column Lifetime & Unpaid Summary */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-4 border-t border-white/[0.08]">
            <div className="rounded-xl bg-[#0E121B] border border-white/[0.07] p-3.5">
              <p className="text-[11px] text-slate-400">Chờ thanh toán</p>
              <p className="text-lg sm:text-xl font-bold text-[#E6C667] tabular-nums mt-1">
                {formatVND(metrics.unpaidTotal)}
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                Giờ: {formatVND(metrics.unpaidHourlyPay)} • HH: {formatVND(metrics.unpaidCommission)}
              </p>
            </div>

            <div className="rounded-xl bg-[#0E121B] border border-white/[0.07] p-3.5">
              <p className="text-[11px] text-slate-400">Tổng thu nhập tích lũy</p>
              <p className="text-lg sm:text-xl font-bold text-emerald-400 tabular-nums mt-1">
                {formatVND(metrics.lifetimeTotal)}
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                Đã chi trả: {formatVND(metrics.lifetimePaid)} ({metrics.totalPayouts} phiếu)
              </p>
            </div>

            <div className="rounded-xl bg-[#0E121B] border border-white/[0.07] p-3.5">
              <p className="text-[11px] text-slate-400">Tổng thời gian làm</p>
              <p className="text-lg sm:text-xl font-bold text-[#F4F4F5] tabular-nums mt-1">
                {formatMinutes(metrics.lifetimeMinutes)}
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                {metrics.totalSessions} ca hoàn tất • {metrics.totalCommissions} khoản HH
              </p>
            </div>

            <div className="rounded-xl bg-[#0E121B] border border-white/[0.07] p-3.5">
              <p className="text-[11px] text-slate-400">Hồ sơ đã ghi nhận</p>
              <p className="text-lg sm:text-xl font-bold text-[#F4F4F5] tabular-nums mt-1">
                {metrics.caseNotesSummary.total} hồ sơ
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                Duyệt: {metrics.caseNotesSummary.approved} • Thu bill:{' '}
                {metrics.caseNotesSummary.collected}
              </p>
            </div>
          </div>
        </section>

        {/* Sub-tabs */}
        <div className="flex overflow-x-auto luxury-card rounded-xl p-1 gap-1">
          {subTabs.map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`flex-1 min-w-fit inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#D4AF37]/16 text-[#E6C667] border border-[#D4AF37]/35'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.04] border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* SUB-TAB 1: THỐNG KÊ RIÊNG CỦA NHÂN VIÊN */}
        {subTab === 'stats' && (
          <SalaryStatsPanel isManager fixedEmployeeId={employee.id} />
        )}

        {/* SUB-TAB 2: LỊCH SỬ CHẤM CÔNG */}
        {subTab === 'attendance' && (
          <section className="space-y-3">
            {recentSessions.length === 0 ? (
              <div className="luxury-card rounded-2xl p-8 text-center text-sm text-slate-400">
                Chưa có phiên chấm công nào
              </div>
            ) : (
              recentSessions.map((s) => (
                <div
                  key={s.id}
                  className="luxury-card rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-[#F4F4F5]">{s.workDate}</span>
                      {s.status === 'OPEN' ? (
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-300">
                          Đang trong ca
                        </span>
                      ) : s.payoutId ? (
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-white/10 text-slate-300">
                          Đã thanh toán
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-500/15 text-amber-300">
                          Chờ thanh toán
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 tabular-nums">
                      Vào: {formatTimeVN(s.checkInAt)} • Ra:{' '}
                      {s.status === 'OPEN' ? '—' : formatTimeVN(s.checkOutAt)} •{' '}
                      {s.status === 'OPEN' ? 'Đang tính' : formatMinutes(s.durationMinutes)}
                    </p>
                    {s.note && <p className="text-xs text-slate-400 italic">{s.note}</p>}
                  </div>

                  <div className="flex items-center gap-3">
                    {s.checkInPhoto && (
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewPhoto({
                            photo: resolveMediaUrl(s.checkInPhoto),
                            title: `${employee.fullName} — Check-in`,
                            subtitle: formatDateTimeVN(s.checkInAt),
                          })
                        }
                        className="w-11 h-11 rounded-xl overflow-hidden border border-white/15 hover:border-[#D4AF37] cursor-pointer"
                      >
                        <img
                          src={resolveMediaUrl(s.checkInPhoto)}
                          alt="Selfie check-in"
                          className="w-full h-full object-cover"
                        />
                      </button>
                    )}
                    {s.checkOutPhoto && (
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewPhoto({
                            photo: resolveMediaUrl(s.checkOutPhoto),
                            title: `${employee.fullName} — Check-out`,
                            subtitle: formatDateTimeVN(s.checkOutAt),
                          })
                        }
                        className="w-11 h-11 rounded-xl overflow-hidden border border-white/15 hover:border-[#D4AF37] cursor-pointer"
                      >
                        <img
                          src={resolveMediaUrl(s.checkOutPhoto)}
                          alt="Selfie check-out"
                          className="w-full h-full object-cover"
                        />
                      </button>
                    )}

                    <div className="text-right min-w-[100px]">
                      {s.status === 'OPEN' ? (
                        <button
                          type="button"
                          onClick={() => handleManualCheckout(s)}
                          className="px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-xs font-semibold text-amber-300 cursor-pointer"
                        >
                          Chốt ra ca
                        </button>
                      ) : (
                        <span className="font-bold text-sm text-emerald-400 tabular-nums">
                          {formatVND(s.earnedAmount)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </section>
        )}

        {/* SUB-TAB 3: HỒ SƠ ĐÃ NOTE */}
        {subTab === 'notes' && (
          <section className="space-y-3">
            {recentCaseNotes.length === 0 ? (
              <div className="luxury-card rounded-2xl p-8 text-center text-sm text-slate-400">
                Nhân viên chưa ghi chú hồ sơ nào
              </div>
            ) : (
              recentCaseNotes.map((n) => (
                <div key={n.id} className="luxury-card rounded-2xl p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-sm text-[#F4F4F5]">{n.customerName}</h3>
                      <p className="text-[11px] text-slate-400">
                        Ngày {n.workDate} • {formatDateTimeVN(n.createdAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          n.status === 'PENDING'
                            ? 'bg-amber-500/15 text-amber-300'
                            : 'bg-emerald-500/15 text-emerald-300'
                        }`}
                      >
                        {n.status === 'PENDING' ? 'Chờ duyệt' : 'Đã duyệt'}
                      </span>
                      {n.status === 'APPROVED' && n.isCollected && (
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#D4AF37]/20 text-[#E6C667] tabular-nums">
                          Đã thu {n.collectedAmount ? formatVND(n.collectedAmount) : ''}
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-300 whitespace-pre-wrap">
                    {n.content}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {(n.proofPhotos || []).map((url, idx) => (
                      <button
                        key={`${n.id}-p-${idx}`}
                        type="button"
                        onClick={() =>
                          setPreviewPhoto({
                            photo: resolveMediaUrl(url),
                            title: `Minh chứng #${idx + 1} — ${n.customerName}`,
                            subtitle: `Ngày ${n.workDate}`,
                          })
                        }
                        className="w-14 h-14 rounded-xl overflow-hidden border border-white/15 hover:border-[#D4AF37] cursor-pointer"
                      >
                        <img
                          src={resolveMediaUrl(url)}
                          alt="Minh chứng"
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                    {n.billPhoto && (
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewPhoto({
                            photo: resolveMediaUrl(n.billPhoto),
                            title: `Bill thu tiền — ${n.customerName}`,
                            subtitle: n.collectedAmount ? formatVND(n.collectedAmount) : n.workDate,
                          })
                        }
                        className="w-14 h-14 rounded-xl overflow-hidden border-2 border-[#D4AF37]/70 cursor-pointer"
                      >
                        <img
                          src={resolveMediaUrl(n.billPhoto)}
                          alt="Bill thu tiền"
                          className="w-full h-full object-cover"
                        />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </section>
        )}

        {/* SUB-TAB 4: HOA HỒNG & LỊCH SỬ LƯƠNG */}
        {subTab === 'finance' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <section className="space-y-2.5">
              <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Gift className="w-3.5 h-3.5 text-[#E6C667]" />
                Hoa hồng gần đây ({recentCommissions.length})
              </h3>
              {recentCommissions.length === 0 ? (
                <div className="luxury-card rounded-2xl p-6 text-center text-xs text-slate-400">
                  Chưa có khoản hoa hồng nào
                </div>
              ) : (
                recentCommissions.map((c) => (
                  <div
                    key={c.id}
                    className="luxury-card rounded-2xl p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#F4F4F5] truncate">{c.description}</p>
                      <p className="text-[11px] text-slate-400">
                        {c.earnedDate} • {c.payoutId ? 'Đã thanh toán' : 'Chờ thanh toán'}
                      </p>
                    </div>
                    <span className="font-bold text-sm text-[#E6C667] tabular-nums shrink-0">
                      +{formatVND(c.amount)}
                    </span>
                  </div>
                ))
              )}
            </section>

            <section className="space-y-2.5">
              <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Receipt className="w-3.5 h-3.5 text-emerald-400" />
                Lịch sử nhận lương ({recentPayouts.length})
              </h3>
              {recentPayouts.length === 0 ? (
                <div className="luxury-card rounded-2xl p-6 text-center text-xs text-slate-400">
                  Chưa có phiếu thanh toán nào
                </div>
              ) : (
                recentPayouts.map((p) => (
                  <div key={p.id} className="luxury-card rounded-2xl p-3.5 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#E6C667]">
                        {formatPayoutBadge(p)}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {p.periodStart === p.periodEnd
                          ? p.periodStart
                          : `${p.periodStart} → ${p.periodEnd}`}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 tabular-nums">
                      {formatMinutes(p.totalMinutes)} • Giờ: {formatVND(p.totalHourlyPay)} • HH:{' '}
                      {formatVND(p.totalCommission)}
                    </p>
                    <div className="flex items-center justify-between pt-1 border-t border-white/[0.06]">
                      <span className="text-[11px] text-slate-400">
                        {formatDateTimeVN(p.paidAt)}
                      </span>
                      <span className="font-bold text-sm text-emerald-400 tabular-nums flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {formatVND(p.finalAmount)}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </section>
          </div>
        )}
      </main>

      {/* Modal Thanh toán trực tiếp cho nhân viên này */}
      {payModalOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-40 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-backdrop"
            onClick={() => {
              if (!actionBusy) setPayModalOpen(false);
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
              className="app-light-surface w-full max-w-xl max-h-[90dvh] flex flex-col rounded-2xl border border-[#B8860B]/35 shadow-2xl overflow-hidden animate-modal-pop"
            >
              <div className="shrink-0 px-5 py-4 border-b border-white/10 flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-[#F4F4F5]">
                    Thanh toán lương — {employee.fullName}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Chốt ca làm, hoa hồng và tạo mã VietQR ngay tại đây
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPayModalOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4 overflow-y-auto">
                {/* Chọn loại: Lương tuần (giờ công) / Bonus ngày / Tháng */}
                <div className="space-y-2.5">
                  <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#0B0E14] border border-white/10">
                    {[
                      { payoutType: 'WEEKLY', payoutScope: 'ATTENDANCE_ONLY', label: 'Lương tuần' },
                      { payoutType: 'DAILY', payoutScope: 'BONUS_ONLY', label: 'Bonus ngày' },
                      { payoutType: 'MONTHLY', payoutScope: 'ALL', label: 'Gộp tháng' },
                    ].map((opt) => {
                      const active =
                        payForm.payoutType === opt.payoutType &&
                        payForm.payoutScope === opt.payoutScope;
                      return (
                        <button
                          key={`${opt.payoutType}:${opt.payoutScope}`}
                          type="button"
                          onClick={() => {
                            const next = {
                              ...payForm,
                              payoutType: opt.payoutType,
                              payoutScope: opt.payoutScope,
                            };
                            setPayForm(next);
                            fetchPayPreview(next);
                          }}
                          className={`py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                            active
                              ? 'bg-[#D4AF37]/20 text-[#E6C667] border border-[#D4AF37]/40'
                              : 'text-slate-400 hover:text-slate-200 border border-transparent'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                    {payForm.payoutType === 'MONTHLY' ? (
                      <input
                        type="month"
                        value={payForm.month}
                        onChange={(e) => {
                          const next = { ...payForm, month: e.target.value };
                          setPayForm(next);
                          fetchPayPreview(next);
                        }}
                        className="w-full px-3.5 py-2 rounded-xl luxury-input text-xs"
                      />
                    ) : (
                      <input
                        type="date"
                        value={payForm.date}
                        onChange={(e) => {
                          const next = { ...payForm, date: e.target.value };
                          setPayForm(next);
                          fetchPayPreview(next);
                        }}
                        className="w-full px-3.5 py-2 rounded-xl luxury-input text-xs"
                      />
                    )}
                    {payForm.payoutType === 'WEEKLY' && (
                      <span className="text-[11px] text-slate-400 shrink-0">
                        T2 → CN:{' '}
                        <strong className="text-[#E6C667]">
                          {getWeekRangeVN(payForm.date).start} → {getWeekRangeVN(payForm.date).end}
                        </strong>
                      </span>
                    )}
                  </div>
                </div>

                {loadingPreview ? (
                  <LuxuryLoader subtext="Đang tính toán phiếu lương" />
                ) : payPreview ? (
                  <div className="space-y-4">
                    {payPreview.openSessionsCount > 0 && (
                      <div className="rounded-xl bg-amber-500/12 border border-amber-500/35 px-3.5 py-2.5 text-xs text-amber-200">
                        Có <strong>{payPreview.openSessionsCount}</strong> phiên chấm công đang mở
                        (chưa Check-out) sẽ không được cộng vào kỳ này.
                      </div>
                    )}

                    {/* Bảng tóm tắt số tiền */}
                    <div className="rounded-xl bg-[#0B0E14] border border-white/[0.08] p-4 space-y-2 text-xs tabular-nums">
                      <div className="flex justify-between text-slate-300">
                        <span>Kỳ thanh toán</span>
                        <span className="font-medium text-[#F4F4F5]">
                          {payPreview.periodStart === payPreview.periodEnd
                            ? payPreview.periodStart
                            : `${payPreview.periodStart} → ${payPreview.periodEnd}`}
                        </span>
                      </div>
                      <div className="flex justify-between text-slate-300">
                        <span>
                          Lương giờ ({payPreview.sessions.length} ca •{' '}
                          {formatMinutes(payPreview.totalMinutes)})
                        </span>
                        <span className="font-semibold text-emerald-400">
                          {formatVND(payPreview.totalHourlyPay)}
                        </span>
                      </div>
                      <div className="flex justify-between text-slate-300">
                        <span>Hoa hồng ({payPreview.commissions.length} khoản)</span>
                        <span className="font-semibold text-[#E6C667]">
                          {formatVND(payPreview.totalCommission)}
                        </span>
                      </div>
                      <div className="flex justify-between pt-2 border-t border-white/10 text-sm font-bold">
                        <span className="text-[#F4F4F5]">Tổng thực chi</span>
                        <span className="text-[#E6C667]">
                          {formatVND(
                            Math.max(0, payPreview.finalAmount + (Number(payForm.adjustment) || 0))
                          )}
                        </span>
                      </div>
                    </div>

                    {/* Điều chỉnh & Ghi chú */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs text-slate-400">
                          Điều chỉnh thưởng (+) / phạt (-)
                        </label>
                        <input
                          type="number"
                          step="1000"
                          value={payForm.adjustment}
                          onChange={(e) =>
                            setPayForm({ ...payForm, adjustment: Number(e.target.value) || 0 })
                          }
                          className="w-full mt-1 px-3.5 py-2 rounded-xl luxury-input text-xs tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="text-xs text-slate-400">Ghi chú phiếu lương</label>
                        <input
                          placeholder="VD: Lương tuần 4..."
                          value={payForm.note}
                          onChange={(e) => setPayForm({ ...payForm, note: e.target.value })}
                          className="w-full mt-1 px-3.5 py-2 rounded-xl luxury-input text-xs"
                        />
                      </div>
                    </div>

                    {/* Mã VietQR */}
                    {(() => {
                      const finalPay = Math.max(
                        0,
                        payPreview.finalAmount + (Number(payForm.adjustment) || 0)
                      );
                      const periodLabel =
                        payPreview.periodStart === payPreview.periodEnd
                          ? payPreview.periodStart
                          : `${payPreview.periodStart} den ${payPreview.periodEnd}`;
                      const qrDesc =
                        payForm.note?.trim() ||
                        (payPreview.payoutScope === 'BONUS_ONLY'
                          ? `Bonus ngay ${periodLabel} ${employee.fullName}`
                          : payPreview.payoutType === 'WEEKLY'
                          ? `Luong tuan ${periodLabel} ${employee.fullName}`
                          : `Thanh toan luong ${periodLabel} ${employee.fullName}`);
                      const qrUrl =
                        employee.bankCode && employee.bankAccountNumber
                          ? buildVietQRUrl({
                              bankCode: employee.bankCode,
                              accountNumber: employee.bankAccountNumber,
                              accountName: employee.bankAccountName || employee.fullName,
                              amount: finalPay,
                              description: qrDesc,
                            })
                          : '';

                      if (!qrUrl) {
                        return (
                          <div className="rounded-xl bg-white/[0.04] border border-white/10 px-3.5 py-3 flex items-center gap-2 text-xs text-slate-300">
                            <Landmark className="w-4 h-4 text-[#E6C667] shrink-0" />
                            <span>
                              Nhân viên chưa cập nhật tài khoản ngân hàng nên chưa tạo được mã
                              VietQR.
                            </span>
                          </div>
                        );
                      }

                      return (
                        <div className="rounded-xl bg-[#0B0E14] border border-[#D4AF37]/30 p-3.5 flex flex-col sm:flex-row items-center gap-3.5">
                          <div className="bg-white p-1.5 rounded-xl shrink-0">
                            <img
                              src={qrUrl}
                              alt="Mã VietQR thanh toán lương"
                              className="w-36 h-auto rounded-lg"
                            />
                          </div>
                          <div className="flex-1 w-full space-y-1.5 text-xs">
                            <div className="flex items-center gap-1.5 text-[#E6C667] font-semibold">
                              <QrCode className="w-4 h-4" />
                              Quét VietQR chuyển khoản ngay
                            </div>
                            <p className="text-slate-300">
                              NH: <strong className="text-white">{getBankLabel(employee.bankCode)}</strong>
                            </p>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono font-bold text-[#E6C667]">
                                {employee.bankAccountNumber}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard?.writeText(employee.bankAccountNumber);
                                  setCopiedAcc(true);
                                  setTimeout(() => setCopiedAcc(false), 1800);
                                }}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/10 hover:bg-white/15 text-[11px] text-slate-200 cursor-pointer"
                              >
                                {copiedAcc ? (
                                  <>
                                    <Check className="w-3 h-3 text-emerald-400" /> Đã copy
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3 h-3" /> Copy
                                  </>
                                )}
                              </button>
                            </div>
                            <p className="text-slate-300 uppercase">
                              {employee.bankAccountName || employee.fullName}
                            </p>
                            <p className="text-emerald-400 font-bold tabular-nums">
                              {formatVND(finalPay)}
                            </p>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                ) : null}
              </div>

              <div className="shrink-0 px-5 py-3.5 bg-[#0E121B] border-t border-white/10 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPayModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-medium text-slate-200 cursor-pointer"
                >
                  Đóng
                </button>
                <button
                  type="button"
                  disabled={!payPreview || loadingPreview || actionBusy}
                  onClick={handleConfirmDirectPayout}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl gold-btn text-xs font-semibold cursor-pointer disabled:opacity-45"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Xác nhận chi lương
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      <PhotoPreviewModal
        photo={previewPhoto?.photo}
        title={previewPhoto?.title}
        subtitle={previewPhoto?.subtitle}
        onClose={() => setPreviewPhoto(null)}
      />

      <ManualCheckoutModal
        session={checkoutTarget}
        employeeName={detail?.employee?.fullName}
        busy={actionBusy}
        onCancel={() => setCheckoutTarget(null)}
        onConfirm={handleConfirmManualCheckout}
      />

      <ConfirmModal
        open={Boolean(confirmState)}
        title={confirmState?.title}
        description={confirmState?.description}
        confirmLabel={confirmState?.confirmLabel}
        variant={confirmState?.variant}
        busy={actionBusy}
        onConfirm={confirmState?.onConfirm}
        onCancel={() => setConfirmState(null)}
      />

      <ToastBanner toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
