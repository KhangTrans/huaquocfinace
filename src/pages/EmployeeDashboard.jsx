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
  Sparkles,
  Landmark,
  X,
  BarChart3,
  FileText,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api, {
  formatDateTimeVN,
  formatMinutes,
  formatTimeVN,
  formatVND,
  resolveMediaUrl,
} from '../api/client';
import SelfieCameraModal from '../components/SelfieCameraModal';
import PhotoPreviewModal from '../components/PhotoPreviewModal';
import LuxurySelect from '../components/LuxurySelect';
import FloatingBottomNav from '../components/FloatingBottomNav';
import SalaryStatsPanel from '../components/SalaryStatsPanel';
import CaseNotesPanel from '../components/CaseNotesPanel';
import LuxuryLoader from '../components/LuxuryLoader';
import { VIETNAM_BANKS, getBankLabel } from '../utils/vietqr';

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
  const validTabs = ['attendance', 'notes', 'commissions', 'payouts', 'stats'];
  const tab = validTabs.includes(routeTab) ? routeTab : 'attendance';
  const setTab = (nextTab) => navigate(`/employee/${nextTab}`);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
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
  const [initialLoading, setInitialLoading] = useState(true);

  const loadData = useCallback(async () => {
    try {
      const [curRes, attRes, comRes, payRes] = await Promise.all([
        api.get('/attendance/current'),
        api.get('/attendance'),
        api.get('/commissions'),
        api.get('/payouts'),
      ]);
      setOpenSession(curRes.data.openSession);
      setSessions(attRes.data.sessions);
      setAttendanceSummary(attRes.data.summary);
      setCommissions(comRes.data.commissions);
      setCommissionSummary(comRes.data.summary);
      setPayouts(payRes.data.payouts);
    } finally {
      setInitialLoading(false);
    }
  }, []);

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
    setNotice('');
    try {
      if (cameraMode === 'check-in') {
        await api.post('/attendance/check-in', { photo: photoDataUrl });
        setNotice('Đã Check-in kèm ảnh selfie thành công!');
      } else {
        const res = await api.post('/attendance/check-out', { photo: photoDataUrl });
        const s = res.data.session;
        setNotice(
          `Đã Check-out! Phiên này: ${formatMinutes(s.durationMinutes)} (+${formatVND(s.earnedAmount)})`
        );
      }
      setCameraMode(null);
      await loadData();
    } catch (err) {
      setNotice(err.response?.data?.message || 'Thao tác thất bại');
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveBank(e) {
    e.preventDefault();
    setNotice('');
    if (!bankForm.bankCode) {
      setNotice('Vui lòng chọn ngân hàng nhận lương');
      return;
    }
    setSavingBank(true);
    try {
      await api.patch('/auth/bank-info', bankForm);
      await refreshUser();
      setShowBankForm(false);
      setNotice('Đã lưu tài khoản ngân hàng nhận lương thành công!');
    } catch (err) {
      setNotice(err.response?.data?.message || 'Lưu thông tin ngân hàng thất bại');
    } finally {
      setSavingBank(false);
    }
  }

  const hh = String(Math.floor(elapsedSec / 3600)).padStart(2, '0');
  const mm = String(Math.floor((elapsedSec % 3600) / 60)).padStart(2, '0');
  const ss = String(elapsedSec % 60).padStart(2, '0');
  const totalUnpaid = (attendanceSummary.unpaidEarned || 0) + (commissionSummary.unpaidAmount || 0);

  const navItems = [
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
    <div className="min-h-dvh bg-[#090B10] text-[#F5F2EB] pb-24 sm:pb-8">
      {/* Top Bar */}
      <header className="bg-[#0C0F17]/90 backdrop-blur-xl border-b border-[#D4AF37]/20 sticky top-0 z-20">
        <div className="max-w-3xl mx-auto px-4 py-3.5 flex items-center justify-between">
          <div className="min-w-0">
            <h1 className="font-bold text-base truncate text-[#F5F2EB]">
              {user.employee?.fullName || user.username}
            </h1>
            <p className="text-xs text-[#D4AF37]/85">
              {formatVND(user.employee?.hourlyRate || 50000)}/giờ •{' '}
              {user.employee?.defaultPayoutCycle === 'DAILY' ? 'Trả theo ngày' : 'Trả theo tháng'}
            </p>
          </div>
          <button
            onClick={logout}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-[#D4AF37]/20 text-xs font-medium text-slate-300 cursor-pointer shrink-0"
          >
            <Power className="w-4 h-4 text-[#F3D57A]" />
            <span className="hidden sm:inline">Đăng xuất</span>
          </button>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-3.5 sm:px-4 pt-4 space-y-4">
        {/* Thẻ Đen VIP - Tổng thu nhập chưa thanh toán */}
        <section className="black-card rounded-3xl p-5 space-y-4 animate-fade-up">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs uppercase tracking-[0.16em] text-[#F3D57A]/80 font-medium">
              <Sparkles className="w-3.5 h-3.5 text-[#F3D57A]" />
              Thu nhập chờ thanh toán
            </div>
            <Wallet className="w-5 h-5 text-[#D4AF37]" />
          </div>

          <p className="font-luxury text-3xl sm:text-4xl font-bold gold-text tabular-nums">
            {formatVND(totalUnpaid)}
          </p>

          <div className="grid grid-cols-2 gap-3 pt-3 border-t border-[#D4AF37]/15">
            <div>
              <div className="text-[11px] uppercase tracking-wider text-slate-400">Lương giờ</div>
              <p className="text-base font-bold text-emerald-400 tabular-nums mt-0.5">
                {formatVND(attendanceSummary.unpaidEarned)}
              </p>
              <p className="text-xs text-slate-400">
                {formatMinutes(attendanceSummary.unpaidMinutes)}
              </p>
            </div>
            <div className="text-right">
              <div className="text-[11px] uppercase tracking-wider text-slate-400">Hoa hồng</div>
              <p className="text-base font-bold text-[#F3D57A] tabular-nums mt-0.5">
                {formatVND(commissionSummary.unpaidAmount)}
              </p>
              <p className="text-xs text-slate-400">{commissions.length} khoản</p>
            </div>
          </div>

          {/* Thanh hiển thị / cài đặt ngân hàng nhận lương */}
          <div className="pt-3 border-t border-[#D4AF37]/15 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0 text-xs">
              <Landmark className="w-4 h-4 text-[#D4AF37] shrink-0" />
              {user.employee?.bankAccountNumber ? (
                <span className="text-slate-300 truncate">
                  {getBankLabel(user.employee.bankCode)} •{' '}
                  <span className="font-mono text-[#F3D57A]">
                    {user.employee.bankAccountNumber}
                  </span>
                </span>
              ) : (
                <span className="text-amber-300/90 truncate">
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
              className="px-3 py-1.5 rounded-xl bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 border border-[#D4AF37]/35 text-[#F3D57A] text-xs font-semibold shrink-0 cursor-pointer"
            >
              {showBankForm ? 'Đóng' : user.employee?.bankAccountNumber ? 'Đổi NH' : 'Cài ngay'}
            </button>
          </div>
        </section>

        {showBankForm && (
          <form
            onSubmit={handleSaveBank}
            className="luxury-card rounded-3xl p-5 space-y-3.5 animate-fade-up"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-sm text-[#F3D57A] flex items-center gap-2">
                <Landmark className="w-4 h-4" />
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
              <label className="text-xs text-slate-400">Ngân hàng *</label>
              <LuxurySelect
                className="mt-1"
                value={bankForm.bankCode}
                onChange={(val) => setBankForm({ ...bankForm, bankCode: val })}
                placeholder="-- Chọn ngân hàng --"
                options={VIETNAM_BANKS}
              />
            </div>

            <div>
              <label className="text-xs text-slate-400">Số tài khoản *</label>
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
              <label className="text-xs text-slate-400">Tên chủ tài khoản (không dấu càng tốt) *</label>
              <input
                required
                placeholder="VD: NGUYEN VAN A"
                value={bankForm.bankAccountName}
                onChange={(e) => setBankForm({ ...bankForm, bankAccountName: e.target.value })}
                className="w-full mt-1 px-3.5 py-2.5 rounded-xl luxury-input uppercase"
              />
            </div>

            <div>
              <label className="text-xs text-slate-400">Email nhận phiếu thanh toán lương</label>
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
              className="w-full py-3 rounded-xl gold-btn text-sm font-bold disabled:opacity-60 cursor-pointer"
            >
              {savingBank ? 'Đang lưu...' : 'Lưu tài khoản nhận lương'}
            </button>
          </form>
        )}

        {/* Card Check-in / Check-out */}
        <section
          className="luxury-card rounded-3xl p-5 space-y-4 animate-fade-up"
          style={{ animationDelay: '70ms' }}
        >
          <div className="flex items-center justify-between">
            <span
              className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold ${
                openSession
                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30'
                  : 'bg-white/5 text-slate-300 border border-white/10'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  openSession ? 'bg-emerald-400 animate-pulse' : 'bg-slate-400'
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
              <p className="text-4xl font-mono font-bold tracking-wider gold-text tabular-nums">
                {hh}:{mm}:{ss}
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Đang ghi nhận thời gian làm việc phiên hiện tại
              </p>
            </div>
          ) : (
            <p className="text-sm text-slate-400 leading-relaxed">
              Chụp ảnh Selfie trực tiếp để bắt đầu tính giờ. Có thể Check-in / Check-out nhiều lần
              trong ngày.
            </p>
          )}

          {openSession ? (
            <button
              onClick={() => setCameraMode('check-out')}
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-2.5 py-4 rounded-2xl bg-gradient-to-r from-rose-600 to-rose-700 hover:brightness-110 active:scale-[0.99] disabled:opacity-60 text-white text-base font-bold shadow-lg shadow-rose-950/50 transition cursor-pointer"
            >
              <Camera className="w-5 h-5" />
              Check-out (Chụp Selfie)
            </button>
          ) : (
            <button
              onClick={() => setCameraMode('check-in')}
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-2.5 py-4 rounded-2xl gold-btn active:scale-[0.99] disabled:opacity-60 text-base font-bold transition cursor-pointer"
            >
              <Camera className="w-5 h-5" />
              Check-in bắt đầu làm
            </button>
          )}
        </section>

        {notice && (
          <div className="rounded-2xl bg-[#D4AF37]/12 border border-[#D4AF37]/35 px-4 py-3 text-sm text-[#F5D77F] flex items-center gap-2 animate-fade-up">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-[#F3D57A]" />
            <span>{notice}</span>
          </div>
        )}

        {/* Desktop Tab Bar */}
        <div className="hidden sm:flex luxury-card rounded-2xl p-1.5 gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`flex-1 inline-flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
                  tab === item.id
                    ? 'gold-btn'
                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </button>
            );
          })}
        </div>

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
                        {p.payoutType === 'DAILY' ? 'Lương ngày' : 'Lương tháng'}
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

          {tab === 'stats' && <SalaryStatsPanel />}

          {tab === 'notes' && (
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
    </div>
  );
}
