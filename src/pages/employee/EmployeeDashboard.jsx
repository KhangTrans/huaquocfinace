import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Clock,
  Wallet,
  Gift,
  Receipt,
  Power,
  Camera,
  CheckCircle2,
  Landmark,
  X,
  BarChart3,
  FileText,
  Radio,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import api, { cachedGet, resolveMediaUrl } from '@/services/api';
import {
  formatDateTimeVN,
  formatMinutes,
  formatPayoutBadge,
  formatPayoutCycleLabel,
  formatTimeVN,
  formatVND,
} from '@/utils/formatters';
import { VIETNAM_BANKS, getBankLabel } from '@/utils/vietqr';
import { SelfieCameraModal } from '@/components/media';
import { FloatingBottomNav } from '@/components/layout';
import {
  EmployeeAvatar,
  LuxuryLoader,
  LuxurySelect,
  PhotoPreviewModal,
  ToastBanner,
  TopLoadingBar,
} from '@/components/ui';
import SalaryStatsPanel from '@/features/salary/SalaryStatsPanel';
import CaseNotesPanel from '@/features/cases/CaseNotesPanel';
import LiveShiftsPanel from '@/features/shifts/LiveShiftsPanel';

export default function EmployeeDashboard() {
  const { user, logout, refreshUser } = useAuth();
  const [openSession, setOpenSession] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [attendanceSummary, setAttendanceSummary] = useState({ unpaidMinutes: 0, unpaidEarned: 0 });
  const [commissions, setCommissions] = useState([]);
  const [commissionSummary, setCommissionSummary] = useState({ unpaidAmount: 0 });
  const [payouts, setPayouts] = useState([]);
  const { tab: routeTab } = useParams();
  const navigate = useNavigate();
  const isLiveStaff = user?.role === 'LIVE_STAFF';
  const validTabs = isLiveStaff
    ? ['attendance', 'shifts', 'payouts']
    : ['attendance', 'notes', 'commissions', 'payouts', 'stats'];
  const tab = validTabs.includes(routeTab) ? routeTab : 'attendance';
  const setTab = (nextTab) => navigate(`/employee/${nextTab}`);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [cameraMode, setCameraMode] = useState(null);
  const [previewPhoto, setPreviewPhoto] = useState(null);
  const [showBankForm, setShowBankForm] = useState(false);
  const [bankForm, setBankForm] = useState({
    bankCode: user.employee?.bankCode || '',
    bankAccountNumber: user.employee?.bankAccountNumber || '',
    bankAccountName: user.employee?.bankAccountName || user.employee?.fullName || '',
    email: user.employee?.email || '',
  });
  const [savingBank, setSavingBank] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async (force = false) => {
    setRefreshing(true);
    try {
      const requests = [
        cachedGet('/attendance/current', { ttlMs: 30_000, force }),
        cachedGet('/attendance', { ttlMs: 60_000, force }),
        isLiveStaff
          ? Promise.resolve({ data: { commissions: [], summary: { unpaidAmount: 0 } } })
          : cachedGet('/commissions', { ttlMs: 120_000, force }),
        cachedGet('/payouts', { ttlMs: 120_000, force }),
      ];
      const [curRes, attRes, comRes, payRes] = await Promise.all(requests);
      setOpenSession(curRes.data.openSession);
      setSessions(attRes.data.sessions);
      setAttendanceSummary(attRes.data.summary);
      setCommissions(comRes.data.commissions);
      setCommissionSummary(comRes.data.summary);
      setPayouts(payRes.data.payouts);
    } finally {
      setInitialLoading(false);
      setRefreshing(false);
    }
  }, [isLiveStaff]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!openSession) {
      setElapsedSec(0);
      return;
    }
    const updateElapsed = () => {
      const diff = Math.max(
        0,
        Math.floor((Date.now() - new Date(openSession.checkInAt).getTime()) / 1000)
      );
      setElapsedSec(diff);
    };
    updateElapsed();
    const timer = setInterval(updateElapsed, 1000);
    return () => clearInterval(timer);
  }, [openSession]);

  async function handleConfirmSelfie(photoDataUrl) {
    setBusy(true);
    try {
      if (cameraMode === 'check-in') {
        await api.post('/attendance/check-in', { photo: photoDataUrl });
        setToast({ type: 'success', text: 'Đã Check-in kèm ảnh selfie thành công!' });
      } else {
        const res = await api.post('/attendance/check-out', { photo: photoDataUrl });
        const s = res.data.session;
        setToast({
          type: 'success',
          text: `Đã Check-out! Phiên này: ${formatMinutes(s.durationMinutes)} (+${formatVND(s.earnedAmount)})`,
        });
      }
      setCameraMode(null);
      await loadData(true);
    } catch (err) {
      setToast({ type: 'error', text: err.response?.data?.message || 'Thao tác thất bại' });
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveBank(e) {
    e.preventDefault();
    if (!bankForm.bankCode) {
      setToast({ type: 'error', text: 'Vui lòng chọn ngân hàng nhận lương' });
      return;
    }
    setSavingBank(true);
    try {
      await api.patch('/auth/bank-info', bankForm);
      await refreshUser();
      setShowBankForm(false);
      setToast({ type: 'success', text: 'Đã lưu tài khoản ngân hàng nhận lương thành công!' });
    } catch (err) {
      setToast({
        type: 'error',
        text: err.response?.data?.message || 'Lưu thông tin ngân hàng thất bại',
      });
    } finally {
      setSavingBank(false);
    }
  }

  async function handleUploadAvatar(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadingAvatar(true);
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Không thể đọc file ảnh'));
        reader.onload = () => {
          const img = new Image();
          img.onerror = () => reject(new Error('File ảnh không hợp lệ'));
          img.onload = () => {
            const maxDim = 480;
            const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
            const canvas = document.createElement('canvas');
            canvas.width = Math.round(img.width * scale);
            canvas.height = Math.round(img.height * scale);
            canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
            resolve(canvas.toDataURL('image/jpeg', 0.86));
          };
          img.src = reader.result;
        };
        reader.readAsDataURL(file);
      });
      await api.patch('/auth/avatar', { avatar: dataUrl });
      await refreshUser();
      setToast({ type: 'success', text: 'Đã cập nhật ảnh đại diện thành công!' });
    } catch (err) {
      setToast({
        type: 'error',
        text: err.response?.data?.message || err.message || 'Cập nhật ảnh đại diện thất bại',
      });
    } finally {
      setUploadingAvatar(false);
    }
  }

  const hh = String(Math.floor(elapsedSec / 3600)).padStart(2, '0');
  const mm = String(Math.floor((elapsedSec % 3600) / 60)).padStart(2, '0');
  const ss = String(elapsedSec % 60).padStart(2, '0');
  const totalUnpaid =
    (attendanceSummary.unpaidEarned || 0) + (isLiveStaff ? 0 : commissionSummary.unpaidAmount || 0);

  const navItems = isLiveStaff
    ? [
        { id: 'attendance', label: 'Chấm công', icon: Clock },
        { id: 'shifts', label: 'Lịch ca', icon: Radio },
        { id: 'payouts', label: 'Thanh toán', icon: Receipt },
      ]
    : [
        { id: 'attendance', label: 'Chấm công', icon: Clock },
        { id: 'notes', label: 'Hồ sơ', icon: FileText },
        { id: 'commissions', label: 'Hoa hồng', icon: Gift },
        { id: 'payouts', label: 'Lương', icon: Receipt },
        { id: 'stats', label: 'Thống kê', icon: BarChart3 },
      ];

  if (initialLoading) {
    return <LuxuryLoader fullScreen subtext="Đang đồng bộ dữ liệu làm việc" />;
  }

  return (
    <div className="min-h-dvh app-bg text-[#F4F4F5] pb-28 sm:pb-8">
      <TopLoadingBar active={refreshing && !initialLoading} label="Đang đồng bộ dữ liệu..." />
      {/* Top Bar */}
      <header className="bg-[#0E121B]/80 backdrop-blur-md border-b border-white/12 sticky top-0 z-20">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <label
              title="Bấm để đổi ảnh đại diện"
              className={`relative cursor-pointer shrink-0 ${
                uploadingAvatar ? 'opacity-50 pointer-events-none' : ''
              }`}
            >
              <EmployeeAvatar
                src={user.employee?.avatar}
                name={user.employee?.fullName || user.username}
                size="sm"
                online={Boolean(openSession)}
              />
              <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-[#D4AF37] text-[#0B0E14] flex items-center justify-center border border-[#0E121B]">
                <Camera className="w-2.5 h-2.5" />
              </span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleUploadAvatar}
              />
            </label>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <h1 className="font-bold text-sm sm:text-base truncate text-[#F4F4F5] leading-tight">
                  {user.employee?.fullName || user.username}
                </h1>
                {isLiveStaff && (
                  <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-fuchsia-500/20 text-fuchsia-300 border border-fuchsia-400/40 shrink-0">
                    LIVE
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-400">
                {formatVND(user.employee?.hourlyRate || 50000)}/giờ •{' '}
                {formatPayoutCycleLabel(user.employee?.defaultPayoutCycle)}
              </p>
            </div>
          </div>
          <button
            onClick={logout}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 text-xs font-medium text-slate-200 cursor-pointer shrink-0"
          >
            <Power className="w-4 h-4 text-[#E6C667]" />
            <span className="hidden sm:inline">Đăng xuất</span>
          </button>
        </div>
      </header>

      <main className={`${tab === 'stats' ? 'max-w-5xl' : 'max-w-4xl'} mx-auto px-3.5 sm:px-4 pt-4 space-y-4 transition-all`}>
        {/* Desktop Tab Bar đặt ngay đầu main để chuyển tab nhanh */}
        <div className="hidden sm:flex luxury-card rounded-xl p-1 gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`flex-1 inline-flex items-center justify-center gap-2 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#D4AF37]/16 text-[#E6C667] border border-[#D4AF37]/35'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.04] border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Thanh trạng thái ca gọn 1 dòng khi ở các tab phụ */}
        {tab !== 'attendance' && openSession && (
          <div className="rounded-xl bg-[#121620] border border-emerald-500/30 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-emerald-300 font-medium">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span>Đang trong ca</span>
              <span className="font-mono font-bold text-[#F4F4F5] tabular-nums">
                {hh}:{mm}:{ss}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setCameraMode('check-out')}
              className="px-2.5 py-1 rounded-lg bg-rose-600/90 hover:bg-rose-500 text-white text-[11px] font-semibold cursor-pointer"
            >
              Check-out
            </button>
          </div>
        )}

        {/* Chỉ hiện thẻ Thu nhập + Check-in đầy đủ ở tab Chấm công để không ép cuộn ở các tab khác */}
        {tab === 'attendance' && (
          <>
            {/* Sao kê thu nhập chờ thanh toán */}
            <section className="black-card rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-400">
                  Thu nhập chờ thanh toán
                </span>
                <Wallet className="w-4 h-4 text-[#E6C667]" />
              </div>

              <p className="text-3xl font-bold text-[#E6C667] tabular-nums tracking-tight">
                {formatVND(totalUnpaid)}
              </p>

              <div
                className={`grid ${
                  isLiveStaff ? 'grid-cols-1' : 'grid-cols-2'
                } gap-3 pt-3 border-t border-white/[0.08]`}
              >
                <div>
                  <div className="text-xs text-slate-400">Lương giờ</div>
                  <p className="text-base font-bold text-emerald-400 tabular-nums mt-0.5">
                    {formatVND(attendanceSummary.unpaidEarned)}
                  </p>
                  <p className="text-xs text-slate-400">
                    {formatMinutes(attendanceSummary.unpaidMinutes)}
                  </p>
                </div>
                {!isLiveStaff && (
                  <div className="text-right">
                    <div className="text-xs text-slate-400">Hoa hồng</div>
                    <p className="text-base font-bold text-[#F4F4F5] tabular-nums mt-0.5">
                      {formatVND(commissionSummary.unpaidAmount)}
                    </p>
                    <p className="text-xs text-slate-400">{commissions.length} khoản</p>
                  </div>
                )}
              </div>

              {/* Thanh hiển thị / cài đặt ngân hàng nhận lương */}
              <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0 text-xs">
                  <Landmark className="w-4 h-4 text-[#E6C667] shrink-0" />
                  {user.employee?.bankAccountNumber ? (
                    <span className="text-slate-300 truncate">
                      {getBankLabel(user.employee.bankCode)} •{' '}
                      <span className="font-mono text-[#E6C667]">
                        {user.employee.bankAccountNumber}
                      </span>
                    </span>
                  ) : (
                    <span className="text-amber-300 truncate">
                      Chưa cài tài khoản ngân hàng nhận lương
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setBankForm({
                      bankCode: user.employee?.bankCode || '',
                      bankAccountNumber: user.employee?.bankAccountNumber || '',
                      bankAccountName: user.employee?.bankAccountName || user.employee?.fullName || '',
                      email: user.employee?.email || '',
                    });
                    setShowBankForm((v) => !v);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-[#E6C667] text-xs font-semibold shrink-0 cursor-pointer"
                >
                  {showBankForm ? 'Đóng' : user.employee?.bankAccountNumber ? 'Đổi NH' : 'Cài ngay'}
                </button>
              </div>
            </section>

            {showBankForm && (
              <form
                onSubmit={handleSaveBank}
                className="luxury-card rounded-2xl p-5 space-y-3.5"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-sm text-[#F4F4F5] flex items-center gap-2">
                    <Landmark className="w-4 h-4 text-[#E6C667]" />
                    Tài khoản ngân hàng nhận lương (VietQR)
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowBankForm(false)}
                    className="text-slate-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div>
                  <label className="text-xs text-slate-300">Ngân hàng *</label>
                  <LuxurySelect
                    className="mt-1"
                    value={bankForm.bankCode}
                    onChange={(val) => setBankForm({ ...bankForm, bankCode: val })}
                    placeholder="-- Chọn ngân hàng --"
                    options={VIETNAM_BANKS}
                  />
                </div>

                <div>
                  <label className="text-xs text-slate-300">Số tài khoản *</label>
                  <input
                    required
                    inputMode="numeric"
                    placeholder="VD: 190368686868"
                    value={bankForm.bankAccountNumber}
                    onChange={(e) => setBankForm({ ...bankForm, bankAccountNumber: e.target.value })}
                    className="w-full mt-1 px-3.5 py-2.5 rounded-xl luxury-input font-mono"
                  />
                </div>

                <div>
                  <label className="text-xs text-slate-300">Tên chủ tài khoản (không dấu càng tốt) *</label>
                  <input
                    required
                    placeholder="VD: NGUYEN VAN A"
                    value={bankForm.bankAccountName}
                    onChange={(e) => setBankForm({ ...bankForm, bankAccountName: e.target.value })}
                    className="w-full mt-1 px-3.5 py-2.5 rounded-xl luxury-input uppercase"
                  />
                </div>

                <div>
                  <label className="text-xs text-slate-300">Email nhận phiếu thanh toán lương</label>
                  <input
                    type="email"
                    placeholder="VD: nhanvien@gmail.com"
                    value={bankForm.email}
                    onChange={(e) => setBankForm({ ...bankForm, email: e.target.value })}
                    className="w-full mt-1 px-3.5 py-2.5 rounded-xl luxury-input"
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingBank}
                  className="w-full py-2.5 rounded-xl gold-btn text-sm font-semibold disabled:opacity-60 cursor-pointer"
                >
                  {savingBank ? 'Đang lưu...' : 'Lưu tài khoản nhận lương'}
                </button>
              </form>
            )}

            {/* Card Check-in / Check-out */}
            <section className="luxury-card rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span
                  className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold ${
                    openSession
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      : 'bg-white/[0.05] text-slate-300 border border-white/10'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      openSession ? 'bg-emerald-400' : 'bg-slate-400'
                    }`}
                  />
                  {openSession ? 'Đang trong ca làm' : 'Sẵn sàng vào ca'}
                </span>
                {openSession && (
                  <span className="text-xs text-slate-400">
                    Vào lúc {formatTimeVN(openSession.checkInAt)}
                  </span>
                )}
              </div>

              {openSession ? (
                <div className="text-center py-2">
                  <p className="text-4xl font-mono font-bold tracking-wider text-[#E6C667] tabular-nums">
                    {hh}:{mm}:{ss}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    Đang ghi nhận thời gian làm việc phiên hiện tại
                  </p>
                </div>
              ) : (
                <p className="text-sm text-slate-400 leading-relaxed">
                  Chụp ảnh Selfie trực tiếp để bắt đầu tính giờ. Có thể Check-in / Check-out nhiều
                  lần trong ngày.
                </p>
              )}

              {openSession ? (
                <button
                  onClick={() => setCameraMode('check-out')}
                  disabled={busy}
                  className="w-full inline-flex items-center justify-center gap-2.5 py-3.5 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-white text-sm font-semibold transition cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  Check-out (Chụp Selfie)
                </button>
              ) : (
                <button
                  onClick={() => setCameraMode('check-in')}
                  disabled={busy}
                  className="w-full inline-flex items-center justify-center gap-2.5 py-3.5 rounded-xl gold-btn disabled:opacity-60 text-sm font-semibold transition cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  Check-in bắt đầu làm
                </button>
              )}
            </section>
          </>
        )}

        {/* Danh sách dạng Card */}
        <section key={tab} className="space-y-3 animate-fade-up">
          {tab === 'attendance' && (
            <>
              <h2 className="text-xs uppercase tracking-widest font-semibold text-[#D4AF37]/80 px-1">
                Lịch sử Check-in / Check-out ({sessions.length})
              </h2>
              {sessions.length === 0 ? (
                <div className="luxury-card rounded-2xl p-8 text-center text-sm text-slate-500">
                  Chưa có phiên chấm công nào
                </div>
              ) : (
                sessions.map((s, idx) => (
                  <div
                    key={s.id}
                    className="luxury-card rounded-2xl p-4 space-y-3 animate-fade-up"
                    style={{ animationDelay: `${Math.min(idx * 45, 280)}ms` }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-sm text-[#F5F2EB]">{s.workDate}</span>
                      {s.status === 'OPEN' ? (
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-400/30">
                          Đang làm
                        </span>
                      ) : s.payoutId ? (
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#D4AF37]/15 text-[#F3D57A] border border-[#D4AF37]/30">
                          Đã thanh toán
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-white/5 text-slate-400">
                          Chưa trả
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <div className="space-y-1 text-sm">
                        <div className="text-slate-300">
                          <span className="text-emerald-400 font-medium">Vào:</span>{' '}
                          {formatTimeVN(s.checkInAt)}
                          {'  •  '}
                          <span className="text-rose-400 font-medium">Ra:</span>{' '}
                          {s.status === 'OPEN' ? '—' : formatTimeVN(s.checkOutAt)}
                        </div>
                        <div className="flex items-center gap-2 text-xs text-slate-400">
                          <span>{formatMinutes(s.durationMinutes)}</span>
                          <span>•</span>
                          <span className="text-sm font-bold text-[#F3D57A] tabular-nums">
                            {formatVND(s.earnedAmount)}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {s.checkInPhoto && (
                          <img
                            src={resolveMediaUrl(s.checkInPhoto)}
                            alt="Check-in"
                            onClick={() =>
                              setPreviewPhoto({
                                photo: resolveMediaUrl(s.checkInPhoto),
                                title: 'Ảnh Selfie Check-in',
                                subtitle: `${s.workDate} • ${formatTimeVN(s.checkInAt)}`,
                              })
                            }
                            className="w-12 h-12 rounded-xl object-cover border-2 border-emerald-400/80 cursor-pointer"
                          />
                        )}
                        {s.checkOutPhoto && (
                          <img
                            src={resolveMediaUrl(s.checkOutPhoto)}
                            alt="Check-out"
                            onClick={() =>
                              setPreviewPhoto({
                                photo: resolveMediaUrl(s.checkOutPhoto),
                                title: 'Ảnh Selfie Check-out',
                                subtitle: `${s.workDate} • ${formatTimeVN(s.checkOutAt)}`,
                              })
                            }
                            className="w-12 h-12 rounded-xl object-cover border-2 border-[#D4AF37] cursor-pointer"
                          />
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </>
          )}

          {tab === 'commissions' && (
            <>
              <h2 className="text-xs uppercase tracking-widest font-semibold text-[#D4AF37]/80 px-1">
                Hoa hồng ({commissions.length})
              </h2>
              {commissions.length === 0 ? (
                <div className="luxury-card rounded-2xl p-8 text-center text-sm text-slate-500">
                  Chưa có khoản hoa hồng nào
                </div>
              ) : (
                commissions.map((c, idx) => (
                  <div
                    key={c.id}
                    className="luxury-card rounded-2xl p-4 flex items-center justify-between gap-3 animate-fade-up"
                    style={{ animationDelay: `${Math.min(idx * 45, 280)}ms` }}
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-sm text-[#F5F2EB] truncate">{c.description}</p>
                      <p className="text-xs text-slate-400 mt-0.5">{c.earnedDate}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-bold text-[#F3D57A] tabular-nums">
                        +{formatVND(c.amount)}
                      </p>
                      <span
                        className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[11px] font-medium ${
                          c.payoutId
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-white/5 text-slate-400'
                        }`}
                      >
                        {c.payoutId ? 'Đã trả' : 'Chưa trả'}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </>
          )}

          {tab === 'payouts' && (
            <>
              <h2 className="text-xs uppercase tracking-widest font-semibold text-[#D4AF37]/80 px-1">
                Lịch sử nhận lương ({payouts.length})
              </h2>
              {payouts.length === 0 ? (
                <div className="luxury-card rounded-2xl p-8 text-center text-sm text-slate-500">
                  Chưa có phiếu thanh toán nào
                </div>
              ) : (
                payouts.map((p, idx) => (
                  <div
                    key={p.id}
                    className="luxury-card rounded-2xl p-4 space-y-2 animate-fade-up"
                    style={{ animationDelay: `${Math.min(idx * 45, 280)}ms` }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#D4AF37]/15 text-[#F3D57A] border border-[#D4AF37]/30">
                        {formatPayoutBadge(p)}
                      </span>
                      <span className="text-xs text-slate-400">
                        {p.periodStart === p.periodEnd
                          ? p.periodStart
                          : `${p.periodStart} → ${p.periodEnd}`}
                      </span>
                    </div>
                    <div className="text-xs text-slate-400">
                      {formatMinutes(p.totalMinutes)} • Giờ: {formatVND(p.totalHourlyPay)} • HH:{' '}
                      {formatVND(p.totalCommission)}
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-white/10">
                      <span className="text-xs text-slate-500">{formatDateTimeVN(p.paidAt)}</span>
                      <span className="text-base font-bold text-emerald-400 tabular-nums">
                        {formatVND(p.finalAmount)}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </>
          )}

          {tab === 'shifts' && isLiveStaff && <LiveShiftsPanel />}

          {tab === 'stats' && !isLiveStaff && <SalaryStatsPanel />}

          {tab === 'notes' && !isLiveStaff && (
            <CaseNotesPanel
              openSession={openSession}
              onGoCheckIn={() => setCameraMode('check-in')}
              onPreviewPhoto={setPreviewPhoto}
            />
          )}
        </section>
      </main>

      {/* Mobile Floating Bottom Navigation */}
      <FloatingBottomNav items={navItems} activeId={tab} onChange={setTab} />

      {cameraMode && (
        <SelfieCameraModal
          mode={cameraMode}
          submitting={busy}
          onCancel={() => setCameraMode(null)}
          onConfirm={handleConfirmSelfie}
        />
      )}

      <PhotoPreviewModal
        photo={previewPhoto?.photo}
        title={previewPhoto?.title}
        subtitle={previewPhoto?.subtitle}
        onClose={() => setPreviewPhoto(null)}
      />

      <ToastBanner toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
