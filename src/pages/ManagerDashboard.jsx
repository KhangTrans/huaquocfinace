import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Users,
  Clock,
  Gift,
  Wallet,
  Plus,
  Power,
  Trash2,
  CheckCircle2,
  Lock,
  Unlock,
  X,
  Crown,
  Landmark,
  QrCode,
  Copy,
  Check,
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
  todayVN,
} from '../api/client';
import PhotoPreviewModal from '../components/PhotoPreviewModal';
import LuxurySelect from '../components/LuxurySelect';
import FloatingBottomNav from '../components/FloatingBottomNav';
import SalaryStatsPanel from '../components/SalaryStatsPanel';
import CaseNotesPanel from '../components/CaseNotesPanel';
import LuxuryLoader from '../components/LuxuryLoader';
import { buildVietQRUrl, getBankLabel } from '../utils/vietqr';

export default function ManagerDashboard() {
  const { user, logout } = useAuth();
  const { tab: routeTab } = useParams();
  const navigate = useNavigate();
  const validTabs = ['employees', 'attendance', 'notes', 'commissions', 'payouts', 'stats'];
  const tab = validTabs.includes(routeTab) ? routeTab : 'employees';
  const setTab = (nextTab) => navigate(`/manager/${nextTab}`);
  const [employees, setEmployees] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [commissions, setCommissions] = useState([]);
  const [payouts, setPayouts] = useState([]);
  const [notice, setNotice] = useState('');
  const [previewPhoto, setPreviewPhoto] = useState(null);
  const [showEmpForm, setShowEmpForm] = useState(false);
  const [showComForm, setShowComForm] = useState(false);

  const [empForm, setEmpForm] = useState({
    fullName: '',
    username: '',
    password: '',
    email: '',
    phone: '',
    hourlyRate: 50000,
    defaultPayoutCycle: 'MONTHLY',
  });

  const [comForm, setComForm] = useState({
    employeeId: '',
    earnedDate: todayVN(),
    amount: '',
    description: '',
  });

  const [filterEmpId, setFilterEmpId] = useState('');

  const [payForm, setPayForm] = useState({
    employeeId: '',
    payoutType: 'DAILY',
    date: todayVN(),
    month: todayVN().slice(0, 7),
    adjustment: 0,
    note: '',
  });
  const [preview, setPreview] = useState(null);
  const [copiedAcc, setCopiedAcc] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);

  const loadAll = useCallback(async () => {
    try {
      const [empRes, attRes, comRes, payRes] = await Promise.all([
        api.get('/employees'),
        api.get('/attendance', { params: filterEmpId ? { employeeId: filterEmpId } : {} }),
        api.get('/commissions'),
        api.get('/payouts'),
      ]);
      setEmployees(empRes.data.employees);
      setSessions(attRes.data.sessions);
      setCommissions(comRes.data.commissions);
      setPayouts(payRes.data.payouts);
    } finally {
      setInitialLoading(false);
    }
  }, [filterEmpId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleCreateEmployee(e) {
    e.preventDefault();
    setNotice('');
    try {
      await api.post('/employees', empForm);
      setNotice(`Đã tạo nhân viên ${empForm.fullName} (tài khoản: ${empForm.username})`);
      setEmpForm({
        fullName: '',
        username: '',
        password: '',
        email: '',
        phone: '',
        hourlyRate: 50000,
        defaultPayoutCycle: 'MONTHLY',
      });
      setShowEmpForm(false);
      await loadAll();
    } catch (err) {
      setNotice(err.response?.data?.message || 'Tạo nhân viên thất bại');
    }
  }

  async function handleToggleActive(emp) {
    await api.patch(`/employees/${emp.id}`, { isActive: !emp.isActive });
    await loadAll();
  }

  async function handleManualCheckout(session) {
    await api.patch(`/attendance/${session.id}`, {
      checkOutAt: new Date().toISOString(),
      note: 'Quản lý chốt check-out thủ công',
    });
    setNotice('Đã chốt Check-out thủ công cho nhân viên');
    await loadAll();
  }

  async function handleCreateCommission(e) {
    e.preventDefault();
    setNotice('');
    if (!comForm.employeeId) {
      setNotice('Vui lòng chọn nhân viên để thêm hoa hồng');
      return;
    }
    try {
      await api.post('/commissions', comForm);
      setNotice('Đã thêm khoản hoa hồng thành công');
      setComForm({ ...comForm, amount: '', description: '' });
      setShowComForm(false);
      await loadAll();
    } catch (err) {
      setNotice(err.response?.data?.message || 'Thêm hoa hồng thất bại');
    }
  }

  async function handleDeleteCommission(id) {
    try {
      await api.delete(`/commissions/${id}`);
      await loadAll();
    } catch (err) {
      setNotice(err.response?.data?.message || 'Không thể xóa hoa hồng');
    }
  }

  async function handlePreviewPayout() {
    if (!payForm.employeeId) {
      setNotice('Vui lòng chọn nhân viên để tính lương');
      return;
    }
    setNotice('');
    const res = await api.get('/payouts/preview', {
      params: {
        employeeId: payForm.employeeId,
        payoutType: payForm.payoutType,
        date: payForm.date,
        month: payForm.month,
      },
    });
    setPreview(res.data);
  }

  async function handleConfirmPayout() {
    setNotice('');
    try {
      const res = await api.post('/payouts', payForm);
      const { payout, emailResult } = res.data;
      let mailNote = '';
      if (emailResult?.status === 'SENT') {
        mailNote = ` • Đã gửi email phiếu lương tới ${emailResult.to}`;
      } else if (emailResult?.status === 'NO_EMAIL') {
        mailNote = ' • (Chưa gửi mail vì nhân viên chưa có email)';
      } else if (emailResult?.status === 'NOT_CONFIGURED') {
        mailNote = ' • (Chưa cấu hình SMTP trong server/.env)';
      } else if (emailResult?.status === 'FAILED') {
        mailNote = ` • (Gửi mail lỗi: ${emailResult.reason})`;
      }
      setNotice(
        `Đã thanh toán ${formatVND(payout.finalAmount)} cho ${payout.employee.fullName}${mailNote}`
      );
      setPreview(null);
      setPayForm({ ...payForm, adjustment: 0, note: '' });
      await loadAll();
    } catch (err) {
      setNotice(err.response?.data?.message || 'Thanh toán thất bại');
    }
  }

  const navItems = [
    { id: 'employees', label: 'Nhân viên', icon: Users },
    { id: 'attendance', label: 'Chấm công', icon: Clock },
    { id: 'notes', label: 'Hồ sơ', icon: FileText },
    { id: 'commissions', label: 'Hoa hồng', icon: Gift },
    { id: 'payouts', label: 'Thanh toán', icon: Wallet },
    { id: 'stats', label: 'Thống kê', icon: BarChart3 },
  ];

  const activeWorkingCount = employees.filter((e) => e.isCheckedIn).length;
  const totalUnpaidPayroll = employees.reduce((sum, e) => sum + (e.unpaidTotal || 0), 0);

  if (initialLoading) {
    return <LuxuryLoader fullScreen subtext="Đang đồng bộ dữ liệu quản trị" />;
  }

  return (
    <div className="min-h-dvh bg-[#090B10] text-[#F5F2EB] pb-24 sm:pb-8">
      {/* Header */}
      <header className="bg-[#0C0F17]/90 backdrop-blur-xl border-b border-[#D4AF37]/20 sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-4 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img
              src="/logo.png"
              alt="HQFince"
              className="w-9 h-9 rounded-xl object-cover border border-[#D4AF37]/40 shrink-0"
            />
            <div>
              <h1 className="font-luxury font-bold text-base gold-text leading-tight">
                HQFince
              </h1>
              <p className="text-[11px] text-slate-400">
                {employees.length} nhân sự •{' '}
                <span className="text-emerald-400">{activeWorkingCount} đang trong ca</span>
              </p>
            </div>
          </div>
          <button
            onClick={logout}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-[#D4AF37]/20 text-xs font-medium text-slate-300 cursor-pointer"
          >
            <Power className="w-4 h-4 text-[#F3D57A]" />
            <span className="hidden sm:inline">{user.username}</span>
          </button>
        </div>
      </header>

      <main className={`${tab === 'stats' ? 'max-w-6xl' : 'max-w-5xl'} mx-auto px-3.5 sm:px-4 pt-4 space-y-4 transition-all`}>
        {/* Banner Quỹ lương chờ thanh toán (ẩn ở tab Thống kê để tránh trùng KPI) */}
        {tab !== 'stats' && (
          <section className="black-card rounded-3xl p-4 sm:p-5 flex items-center justify-between gap-4 animate-fade-up">
            <div>
              <p className="text-[11px] uppercase tracking-[0.18em] text-[#F3D57A]/80">
                Quỹ lương & hoa hồng chờ chi
              </p>
              <p className="font-luxury text-2xl sm:text-3xl font-bold gold-text tabular-nums mt-1">
                {formatVND(totalUnpaidPayroll)}
              </p>
            </div>
            <div className="text-right">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-400/30">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                {activeWorkingCount} đang làm
              </span>
            </div>
          </section>
        )}

        {/* Desktop Tabs */}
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

        {notice && (
          <div className="rounded-2xl bg-[#D4AF37]/12 border border-[#D4AF37]/35 px-4 py-3 text-sm text-[#F5D77F] animate-fade-up">
            {notice}
          </div>
        )}

        {/* TAB 1: NHÂN VIÊN */}
        {tab === 'employees' && (
          <div key="employees" className="space-y-4 animate-fade-up">
            <div className="flex items-center justify-between">
              <h2 className="text-xs uppercase tracking-widest font-semibold text-[#D4AF37]/80">
                Danh sách nhân viên ({employees.length})
              </h2>
              <button
                onClick={() => setShowEmpForm((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl gold-btn text-xs font-bold cursor-pointer"
              >
                {showEmpForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                {showEmpForm ? 'Đóng form' : 'Tạo nhân viên'}
              </button>
            </div>

            {showEmpForm && (
              <form
                onSubmit={handleCreateEmployee}
                className="luxury-card rounded-2xl p-4 space-y-3 animate-fade-up"
              >
                <h3 className="font-semibold text-sm text-[#F3D57A]">
                  Thêm nhân viên & cấp tài khoản
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    required
                    placeholder="Họ và tên *"
                    value={empForm.fullName}
                    onChange={(e) => setEmpForm({ ...empForm, fullName: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl luxury-input"
                  />
                  <input
                    required
                    autoCapitalize="none"
                    placeholder="Tên đăng nhập (username) *"
                    value={empForm.username}
                    onChange={(e) => setEmpForm({ ...empForm, username: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl luxury-input"
                  />
                  <input
                    required
                    type="password"
                    placeholder="Mật khẩu (tối thiểu 6 ký tự) *"
                    value={empForm.password}
                    onChange={(e) => setEmpForm({ ...empForm, password: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl luxury-input"
                  />
                  <input
                    type="email"
                    placeholder="Email nhận phiếu lương"
                    value={empForm.email}
                    onChange={(e) => setEmpForm({ ...empForm, email: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl luxury-input"
                  />
                  <input
                    placeholder="Số điện thoại"
                    value={empForm.phone}
                    onChange={(e) => setEmpForm({ ...empForm, phone: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl luxury-input"
                  />
                  <div>
                    <label className="text-xs text-slate-400">Lương mỗi giờ (VNĐ)</label>
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      value={empForm.hourlyRate}
                      onChange={(e) =>
                        setEmpForm({ ...empForm, hourlyRate: Number(e.target.value) })
                      }
                      className="w-full mt-1 px-3.5 py-2.5 rounded-xl luxury-input"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-400">Chu kỳ trả lương mặc định</label>
                    <LuxurySelect
                      className="mt-1"
                      value={empForm.defaultPayoutCycle}
                      onChange={(val) => setEmpForm({ ...empForm, defaultPayoutCycle: val })}
                      options={[
                        { value: 'MONTHLY', label: 'Theo tháng' },
                        { value: 'DAILY', label: 'Theo ngày' },
                      ]}
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="w-full py-3 rounded-xl gold-btn text-sm font-bold cursor-pointer"
                >
                  Lưu & cấp tài khoản
                </button>
              </form>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {employees.map((emp, idx) => (
                <div
                  key={emp.id}
                  className="luxury-card rounded-2xl p-4 space-y-3 hover:-translate-y-0.5 animate-fade-up"
                  style={{ animationDelay: `${Math.min(idx * 45, 280)}ms` }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-[#F5F2EB]">{emp.fullName}</div>
                      <div className="text-xs text-slate-400">
                        @{emp.username} {emp.phone ? `• ${emp.phone}` : ''}
                      </div>
                      {emp.email && (
                        <div className="text-[11px] text-slate-400 truncate">{emp.email}</div>
                      )}
                    </div>
                    {emp.isCheckedIn ? (
                      <span className="px-2.5 py-1 rounded-full text-xs bg-emerald-500/15 text-emerald-300 border border-emerald-400/30 font-semibold shrink-0">
                        Đang làm
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded-full text-xs bg-white/5 text-slate-400 shrink-0">
                        Đang nghỉ
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 rounded-xl bg-black/35 border border-white/5 p-3 text-xs">
                    <div>
                      <span className="text-slate-400">Đơn giá / Chu kỳ</span>
                      <p className="font-semibold text-[#F5F2EB] mt-0.5">
                        {formatVND(emp.hourlyRate)}/h •{' '}
                        {emp.defaultPayoutCycle === 'DAILY' ? 'Ngày' : 'Tháng'}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="text-slate-400">Chưa thanh toán</span>
                      <p className="font-bold text-[#F3D57A] tabular-nums mt-0.5">
                        {formatVND(emp.unpaidTotal)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <div className="text-xs text-slate-400 space-y-0.5">
                      <div>
                        {formatMinutes(emp.unpaidMinutes)} + HH {formatVND(emp.unpaidCommission)}
                      </div>
                      {emp.bankAccountNumber && (
                        <div className="text-[#D4AF37]/85 font-mono text-[11px]">
                          {emp.bankCode} • {emp.bankAccountNumber}
                        </div>
                      )}
                    </div>
                    <button
                      onClick={() => handleToggleActive(emp)}
                      className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer ${
                        emp.isActive
                          ? 'bg-white/5 text-slate-300 hover:bg-rose-500/15 hover:text-rose-300 border border-white/10'
                          : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                      }`}
                    >
                      {emp.isActive ? (
                        <>
                          <Lock className="w-3.5 h-3.5" /> Khóa TK
                        </>
                      ) : (
                        <>
                          <Unlock className="w-3.5 h-3.5" /> Mở khóa
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 2: CHẤM CÔNG */}
        {tab === 'attendance' && (
          <div key="attendance" className="space-y-3 animate-fade-up">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs uppercase tracking-widest font-semibold text-[#D4AF37]/80">
                Phiên chấm công ({sessions.length})
              </h2>
              <LuxurySelect
                className="min-w-[185px]"
                value={filterEmpId}
                onChange={setFilterEmpId}
                placeholder="Tất cả nhân viên"
                options={[
                  { value: '', label: 'Tất cả nhân viên' },
                  ...employees.map((e) => ({
                    value: e.id,
                    label: e.fullName,
                    sublabel: `@${e.username}`,
                  })),
                ]}
              />
            </div>

            {sessions.length === 0 ? (
              <div className="luxury-card rounded-2xl p-8 text-center text-sm text-slate-500">
                Chưa có dữ liệu chấm công
              </div>
            ) : (
              sessions.map((s, idx) => (
                <div
                  key={s.id}
                  className="luxury-card rounded-2xl p-4 space-y-3 animate-fade-up"
                  style={{ animationDelay: `${Math.min(idx * 45, 280)}ms` }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="font-bold text-sm text-[#F5F2EB]">
                        {s.employee.fullName}
                      </span>
                      <span className="text-xs text-slate-400 ml-2">{s.workDate}</span>
                    </div>
                    {s.payoutId ? (
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#D4AF37]/15 text-[#F3D57A] border border-[#D4AF37]/30">
                        Đã trả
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
                        {' • '}
                        <span className="text-rose-400 font-medium">Ra:</span>{' '}
                        {s.status === 'OPEN' ? 'Chưa ra' : formatTimeVN(s.checkOutAt)}
                      </div>
                      <div className="text-xs text-slate-400">
                        {formatMinutes(s.durationMinutes)} •{' '}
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
                              title: `${s.employee.fullName} • Check-in`,
                              subtitle: `${s.workDate} lúc ${formatTimeVN(s.checkInAt)}`,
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
                              title: `${s.employee.fullName} • Check-out`,
                              subtitle: `${s.workDate} lúc ${formatTimeVN(s.checkOutAt)}`,
                            })
                          }
                          className="w-12 h-12 rounded-xl object-cover border-2 border-[#D4AF37] cursor-pointer"
                        />
                      )}
                    </div>
                  </div>

                  {s.status === 'OPEN' && (
                    <button
                      onClick={() => handleManualCheckout(s)}
                      className="w-full py-2.5 rounded-xl bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 border border-[#D4AF37]/35 text-[#F3D57A] text-xs font-semibold cursor-pointer"
                    >
                      Chốt Check-out thủ công ngay
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {/* TAB 3: HOA HỒNG */}
        {tab === 'commissions' && (
          <div key="commissions" className="space-y-4 animate-fade-up">
            <div className="flex items-center justify-between">
              <h2 className="text-xs uppercase tracking-widest font-semibold text-[#D4AF37]/80">
                Danh sách hoa hồng ({commissions.length})
              </h2>
              <button
                onClick={() => setShowComForm((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl gold-btn text-xs font-bold cursor-pointer"
              >
                {showComForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                {showComForm ? 'Đóng form' : 'Thêm hoa hồng'}
              </button>
            </div>

            {showComForm && (
              <form
                onSubmit={handleCreateCommission}
                className="luxury-card rounded-2xl p-4 space-y-3 animate-fade-up"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <LuxurySelect
                    value={comForm.employeeId}
                    onChange={(val) => setComForm({ ...comForm, employeeId: val })}
                    placeholder="-- Chọn nhân viên --"
                    options={employees.map((e) => ({
                      value: e.id,
                      label: e.fullName,
                      sublabel: `@${e.username}`,
                    }))}
                  />
                  <input
                    type="date"
                    required
                    value={comForm.earnedDate}
                    onChange={(e) => setComForm({ ...comForm, earnedDate: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl luxury-input"
                  />
                  <input
                    type="number"
                    required
                    min={1000}
                    step={1000}
                    placeholder="Số tiền hoa hồng (VNĐ)"
                    value={comForm.amount}
                    onChange={(e) => setComForm({ ...comForm, amount: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl luxury-input"
                  />
                  <input
                    required
                    placeholder="Lý do / Mã đơn hàng"
                    value={comForm.description}
                    onChange={(e) => setComForm({ ...comForm, description: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl luxury-input"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-3 rounded-xl gold-btn text-sm font-bold cursor-pointer"
                >
                  Lưu hoa hồng
                </button>
              </form>
            )}

            <div className="space-y-3">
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
                      <p className="font-bold text-sm text-[#F5F2EB]">{c.employee.fullName}</p>
                      <p className="text-sm text-slate-300 truncate">{c.description}</p>
                      <p className="text-xs text-slate-500 mt-0.5">{c.earnedDate}</p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right">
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
                      {!c.payoutId && (
                        <button
                          onClick={() => handleDeleteCommission(c.id)}
                          className="p-2 rounded-xl bg-white/5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* TAB 4: THANH TOÁN LƯƠNG */}
        {tab === 'payouts' && (
          <div key="payouts" className="space-y-4 animate-fade-up">
            <div className="luxury-card rounded-2xl p-4 space-y-3">
              <h2 className="font-bold text-sm text-[#F3D57A]">
                Chốt & Thanh toán lương (Ngày / Tháng)
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <LuxurySelect
                  value={payForm.employeeId}
                  onChange={(val) => {
                    setPayForm({ ...payForm, employeeId: val });
                    setPreview(null);
                  }}
                  placeholder="-- Chọn nhân viên --"
                  options={employees.map((e) => ({
                    value: e.id,
                    label: e.fullName,
                    sublabel: `@${e.username}`,
                  }))}
                />

                <LuxurySelect
                  value={payForm.payoutType}
                  onChange={(val) => {
                    setPayForm({ ...payForm, payoutType: val });
                    setPreview(null);
                  }}
                  options={[
                    { value: 'DAILY', label: 'Thanh toán theo ngày' },
                    { value: 'MONTHLY', label: 'Thanh toán theo tháng' },
                  ]}
                />

                {payForm.payoutType === 'DAILY' ? (
                  <input
                    type="date"
                    value={payForm.date}
                    onChange={(e) => {
                      setPayForm({ ...payForm, date: e.target.value });
                      setPreview(null);
                    }}
                    className="px-3.5 py-2.5 rounded-xl luxury-input"
                  />
                ) : (
                  <input
                    type="month"
                    value={payForm.month}
                    onChange={(e) => {
                      setPayForm({ ...payForm, month: e.target.value });
                      setPreview(null);
                    }}
                    className="px-3.5 py-2.5 rounded-xl luxury-input"
                  />
                )}

                <button
                  type="button"
                  onClick={handlePreviewPayout}
                  className="py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-[#D4AF37]/30 text-[#F3D57A] text-sm font-semibold cursor-pointer"
                >
                  Tính tiền kỳ này
                </button>
              </div>

              {preview && (
                <div className="black-card rounded-2xl p-4 space-y-3 animate-fade-up">
                  {preview.openSessionsCount > 0 && (
                    <div className="rounded-xl bg-amber-500/15 border border-amber-400/30 px-3 py-2 text-xs text-amber-200">
                      Còn {preview.openSessionsCount} phiên chưa Check-out (chưa cộng vào phiếu này).
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <div className="text-xs text-slate-400">
                        Tổng giờ ({preview.sessions.length} phiên)
                      </div>
                      <div className="font-semibold text-[#F5F2EB]">
                        {formatMinutes(preview.totalMinutes)}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs text-slate-400">Lương giờ</div>
                      <div className="font-semibold text-emerald-400 tabular-nums">
                        {formatVND(preview.totalHourlyPay)}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-400">
                        Hoa hồng ({preview.commissions.length} khoản)
                      </div>
                      <div className="font-semibold text-[#F3D57A] tabular-nums">
                        {formatVND(preview.totalCommission)}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs text-slate-400">Tổng thực chi</div>
                      <div className="font-luxury text-xl font-bold gold-text tabular-nums">
                        {formatVND(preview.finalAmount + (Number(payForm.adjustment) || 0))}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                    <input
                      type="number"
                      placeholder="Thưởng (+) / Trừ (-)"
                      value={payForm.adjustment}
                      onChange={(e) => setPayForm({ ...payForm, adjustment: e.target.value })}
                      className="px-3.5 py-2.5 rounded-xl luxury-input"
                    />
                    <input
                      placeholder="Ghi chú phiếu chi"
                      value={payForm.note}
                      onChange={(e) => setPayForm({ ...payForm, note: e.target.value })}
                      className="px-3.5 py-2.5 rounded-xl luxury-input"
                    />
                    <button
                      type="button"
                      onClick={handleConfirmPayout}
                      className="inline-flex items-center justify-center gap-2 py-3 rounded-xl gold-btn text-sm font-bold cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      Xác nhận chi lương
                    </button>
                  </div>

                  {/* Mã VietQR quét chuyển khoản trực tiếp */}
                  {(() => {
                    const finalPay = Math.max(
                      0,
                      preview.finalAmount + (Number(payForm.adjustment) || 0)
                    );
                    const empBank = preview.employee;
                    const periodLabel =
                      preview.periodStart === preview.periodEnd
                        ? preview.periodStart
                        : `${preview.periodStart} den ${preview.periodEnd}`;
                    const qrDesc =
                      payForm.note?.trim() ||
                      `Thanh toan luong ${periodLabel} ${empBank?.fullName || ''}`;
                    const qrUrl =
                      empBank?.bankCode && empBank?.bankAccountNumber
                        ? buildVietQRUrl({
                            bankCode: empBank.bankCode,
                            accountNumber: empBank.bankAccountNumber,
                            accountName: empBank.bankAccountName || empBank.fullName,
                            amount: finalPay,
                            description: qrDesc,
                          })
                        : '';

                    if (!qrUrl) {
                      return (
                        <div className="rounded-xl bg-white/5 border border-white/10 px-3.5 py-3 flex items-center gap-2.5 text-xs text-slate-300">
                          <Landmark className="w-4 h-4 text-[#D4AF37] shrink-0" />
                          <span>
                            Nhân viên <strong>{empBank?.fullName}</strong> chưa nhập tài khoản ngân
                            hàng nhận lương nên chưa tạo được mã VietQR.
                          </span>
                        </div>
                      );
                    }

                    return (
                      <div className="rounded-2xl bg-[#0B0E16] border border-[#D4AF37]/35 p-4 flex flex-col sm:flex-row items-center gap-4 animate-fade-up">
                        <div className="bg-white p-2 rounded-2xl shadow-lg shrink-0">
                          <img
                            src={qrUrl}
                            alt="Mã VietQR thanh toán lương"
                            className="w-48 sm:w-44 h-auto rounded-xl"
                          />
                        </div>
                        <div className="flex-1 w-full space-y-2 text-xs sm:text-sm">
                          <div className="flex items-center gap-1.5 text-[#F3D57A] font-semibold">
                            <QrCode className="w-4 h-4" />
                            Quét mã VietQR để chuyển lương ngay
                          </div>
                          <div className="space-y-1 text-slate-300">
                            <div>
                              <span className="text-slate-500">Ngân hàng:</span>{' '}
                              <span className="font-medium text-[#F5F2EB]">
                                {getBankLabel(empBank.bankCode)}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-slate-500">Số TK:</span>
                              <span className="font-mono font-bold text-[#F3D57A]">
                                {empBank.bankAccountNumber}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard?.writeText(empBank.bankAccountNumber);
                                  setCopiedAcc(true);
                                  setTimeout(() => setCopiedAcc(false), 1800);
                                }}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/10 hover:bg-white/15 text-[11px] text-slate-200 cursor-pointer"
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
                            <div>
                              <span className="text-slate-500">Chủ TK:</span>{' '}
                              <span className="font-semibold uppercase text-[#F5F2EB]">
                                {empBank.bankAccountName || empBank.fullName}
                              </span>
                            </div>
                            <div>
                              <span className="text-slate-500">Số tiền:</span>{' '}
                              <span className="font-bold text-emerald-400">
                                {formatVND(finalPay)}
                              </span>
                            </div>
                          </div>
                          <p className="text-[11px] text-slate-500 pt-1">
                            Mở app ngân hàng quét mã trên để chuyển khoản, sau đó bấm{' '}
                            <strong className="text-[#F3D57A]">Xác nhận chi lương</strong> để chốt
                            phiếu.
                          </p>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}
            </div>

            <h3 className="text-xs uppercase tracking-widest font-semibold text-[#D4AF37]/80 px-1">
              Lịch sử đã thanh toán ({payouts.length})
            </h3>
            <div className="space-y-3">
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
                      <span className="font-bold text-sm text-[#F5F2EB]">
                        {p.employee.fullName}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#D4AF37]/15 text-[#F3D57A] border border-[#D4AF37]/30">
                        {p.payoutType === 'DAILY' ? 'Theo ngày' : 'Theo tháng'}
                      </span>
                    </div>
                    <div className="text-xs text-slate-400">
                      Kỳ:{' '}
                      {p.periodStart === p.periodEnd
                        ? p.periodStart
                        : `${p.periodStart} → ${p.periodEnd}`}{' '}
                      • {formatMinutes(p.totalMinutes)}
                    </div>
                    <div className="text-xs text-slate-400">
                      Lương giờ: {formatVND(p.totalHourlyPay)} • Hoa hồng:{' '}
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
            </div>
          </div>
        )}

        {/* TAB 5: THỐNG KÊ LƯƠNG */}
        {tab === 'stats' && <SalaryStatsPanel isManager employees={employees} />}

        {/* TAB 6: QUẢN LÝ NOTE HỒ SƠ */}
        {tab === 'notes' && (
          <CaseNotesPanel
            isManager
            employees={employees}
            onPreviewPhoto={setPreviewPhoto}
          />
        )}
      </main>

      {/* Mobile Floating Bottom Navigation */}
      <FloatingBottomNav items={navItems} activeId={tab} onChange={setTab} />

      <PhotoPreviewModal
        photo={previewPhoto?.photo}
        title={previewPhoto?.title}
        subtitle={previewPhoto?.subtitle}
        onClose={() => setPreviewPhoto(null)}
      />
    </div>
  );
}
