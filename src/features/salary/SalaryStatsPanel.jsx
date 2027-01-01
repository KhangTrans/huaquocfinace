import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  AreaChart,
  BarChart,
  Bar,
  Line,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  BarChart3,
  TrendingUp,
  TrendingDown,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Gift,
  Download,
  RefreshCw,
  ArrowUpDown,
  Users,
  CheckCircle2,
  Hourglass,
  Activity,
  Award,
  Wallet,
  Printer,
  Layers,
  Loader2,
} from 'lucide-react';
import api, { buildCacheKey, cachedGet, getCachedEntry } from '@/services/api';
import { formatMinutes, formatVND, todayVN } from '@/utils/formatters';
import { LuxuryLoader, LuxurySelect, TopLoadingBar } from '@/components/ui';

const PERIOD_OPTIONS = [
  { id: 'day', label: 'Theo ngày', unit: 'ngày', spanLabel: '14 ngày' },
  { id: 'week', label: 'Theo tuần', unit: 'tuần', spanLabel: '8 tuần' },
  { id: 'month', label: 'Theo tháng', unit: 'tháng', spanLabel: '12 tháng' },
];

const CHART_MODES = [
  { id: 'composed', label: 'Tổng hợp', icon: Layers },
  { id: 'area', label: 'Xu hướng', icon: Activity },
  { id: 'settlement', label: 'Chi trả', icon: Wallet },
];

const STATUS_FILTERS = [
  { id: 'all', label: 'Tất cả' },
  { id: 'active', label: 'Có phát sinh' },
  { id: 'unpaid', label: 'Chờ chi' },
  { id: 'paid', label: 'Đã chi' },
];

function shiftAnchorDate(ymd, period, direction) {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (period === 'day') {
    dt.setUTCDate(dt.getUTCDate() + direction * 14);
  } else if (period === 'week') {
    dt.setUTCDate(dt.getUTCDate() + direction * 56);
  } else {
    dt.setUTCMonth(dt.getUTCMonth() + direction * 6);
  }
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function formatCompactVND(amount) {
  const n = Number(amount) || 0;
  if (n === 0) return '0';
  const sign = n < 0 ? '-' : '';
  const abs = Math.abs(n);
  if (abs >= 1_000_000_000) return `${sign}${(abs / 1_000_000_000).toFixed(1).replace(/\.0$/, '')} tỷ`;
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(1).replace(/\.0$/, '')} tr`;
  if (abs >= 1_000) return `${sign}${Math.round(abs / 1_000)}k`;
  return `${sign}${abs}`;
}

function MiniSparkline({ data, dataKey, color, gradId }) {
  return (
    <div className="h-11 w-full -mx-1">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 4, right: 2, left: 2, bottom: 0 }}>
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.35} />
              <stop offset="100%" stopColor={color} stopOpacity={0.0} />
            </linearGradient>
          </defs>
          <Area
            type="monotone"
            dataKey={dataKey}
            stroke={color}
            strokeWidth={1.8}
            fill={`url(#${gradId})`}
            dot={false}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

function ChartTooltip({ active, payload }) {
  if (!active || !payload || !payload.length) return null;
  const b = payload[0]?.payload;
  if (!b) return null;

  return (
    <div className="rounded-2xl bg-[#24170E]/96 backdrop-blur-xl border border-[#D4AF37]/38 shadow-[10px_16px_38px_rgba(5,2,0,0.82),inset_1px_1px_0_rgba(255,232,175,0.12)] p-3.5 min-w-[215px] text-xs space-y-2 text-[#FAF4E6]">
      <div className="flex items-center justify-between gap-3 border-b border-[#D4AF37]/20 pb-2">
        <span className="font-bold text-[#F3D57A]">{b.fullLabel}</span>
        <span className="text-[11px] text-[#C2B094]">{formatMinutes(b.totalMinutes)}</span>
      </div>
      <div className="space-y-1.5 tabular-nums">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-[#E6DAC4]">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            Lương giờ
          </span>
          <span className="font-semibold text-emerald-400">{formatVND(b.hourlyPay)}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-[#E6DAC4]">
            <span className="w-2 h-2 rounded-full bg-[#F3D57A]" />
            Hoa hồng
          </span>
          <span className="font-semibold text-[#F3D57A]">{formatVND(b.commission)}</span>
        </div>
        <div className="flex items-center justify-between pt-1.5 border-t border-[#D4AF37]/20">
          <span className="font-semibold text-[#FAF4E6]">Tổng lương</span>
          <span className="font-bold text-[#F3D57A] text-sm">{formatVND(b.totalSalary)}</span>
        </div>
        <div className="flex items-center justify-between text-[11px] text-[#C2B094]">
          <span>Đã chi: {formatCompactVND(b.paidAmount)}</span>
          <span className="text-amber-300 font-medium">Chờ: {formatCompactVND(b.unpaidAmount)}</span>
        </div>
      </div>
    </div>
  );
}

export default function SalaryStatsPanel({
  isManager = false,
  employees = [],
  fixedEmployeeId = '',
}) {
  const [period, setPeriod] = useState('day');
  const [employeeId, setEmployeeId] = useState(fixedEmployeeId || '');
  const activeEmployeeId = fixedEmployeeId || employeeId;
  const [anchorDate, setAnchorDate] = useState(todayVN());
  const [chartMode, setChartMode] = useState('composed'); // composed | area | settlement
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedKey, setSelectedKey] = useState(null);
  const [statusFilter, setStatusFilter] = useState('all'); // all | active | unpaid | paid
  const [sortBy, setSortBy] = useState('date'); // date | amount | minutes
  const [exporting, setExporting] = useState(false);

  const today = todayVN();

  const fetchStats = useCallback(
    async (force = false) => {
      const params = { period, anchorDate };
      if (isManager && activeEmployeeId) {
        params.employeeId = activeEmployeeId;
      }

      const key = buildCacheKey('/stats/salary', params);
      const cached = !force ? getCachedEntry(key, 120_000) : null;

      if (cached?.data) {
        setData(cached.data);
        const cBuckets = cached.data.buckets || [];
        if (cBuckets.length > 0) {
          const lastActive = [...cBuckets].reverse().find((b) => b.totalSalary > 0);
          setSelectedKey((lastActive || cBuckets[cBuckets.length - 1]).key);
        }
        if (cached.isFresh) {
          setLoading(false);
          return;
        }
      }

      setLoading(true);
      setError('');
      try {
        const res = await cachedGet('/stats/salary', { params, ttlMs: 120_000, force });
        setData(res.data);
        const buckets = res.data.buckets || [];
        if (buckets.length > 0) {
          const lastActive = [...buckets].reverse().find((b) => b.totalSalary > 0);
          setSelectedKey((lastActive || buckets[buckets.length - 1]).key);
        } else {
          setSelectedKey(null);
        }
      } catch (err) {
        setError(err.response?.data?.message || 'Không thể tải dữ liệu thống kê');
      } finally {
        setLoading(false);
      }
    },
    [period, anchorDate, activeEmployeeId, isManager]
  );

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  const periodMeta = PERIOD_OPTIONS.find((p) => p.id === period) || PERIOD_OPTIONS[0];
  const buckets = data?.buckets || [];
  const summary = data?.summary;
  const byEmployee = data?.byEmployee || [];

  const activeBucket = useMemo(() => {
    if (!buckets.length) return null;
    return buckets.find((b) => b.key === selectedKey) || buckets[buckets.length - 1];
  }, [buckets, selectedKey]);

  const maxBucketSalary = useMemo(
    () => Math.max(1, ...buckets.map((b) => b.totalSalary || 0)),
    [buckets]
  );

  const tableRows = useMemo(() => {
    let rows = [...buckets].reverse();
    if (statusFilter === 'active') rows = rows.filter((b) => b.totalSalary > 0);
    else if (statusFilter === 'unpaid') rows = rows.filter((b) => b.unpaidAmount > 0);
    else if (statusFilter === 'paid') rows = rows.filter((b) => b.totalSalary > 0 && b.unpaidAmount === 0);

    if (sortBy === 'amount') rows.sort((a, b) => b.totalSalary - a.totalSalary);
    else if (sortBy === 'minutes') rows.sort((a, b) => b.totalMinutes - a.totalMinutes);
    return rows;
  }, [buckets, statusFilter, sortBy]);

  const isAtToday = anchorDate >= today;

  function handleShift(dir) {
    const next = shiftAnchorDate(anchorDate, period, dir);
    setAnchorDate(next > today ? today : next);
  }

  async function handleExportExcel() {
    if (!buckets.length || exporting) return;
    setExporting(true);
    setError('');
    try {
      const params = { period, anchorDate };
      if (isManager && activeEmployeeId) {
        params.employeeId = activeEmployeeId;
      }
      const res = await api.get('/stats/export-excel', {
        params,
        responseType: 'blob',
      });
      const blob = new Blob([res.data], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Bao-Cao-Thanh-Toan-Luong-${period}-${data?.rangeStart || today}_den_${data?.rangeEnd || today}.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      setError('Không thể xuất file Excel. Vui lòng thử lại.');
    } finally {
      setExporting(false);
    }
  }

  const totalSalary = summary?.totalSalary || 0;
  const totalHourly = summary?.totalHourlyPay || 0;
  const totalCommission = summary?.totalCommission || 0;
  const totalPaid = summary?.totalPaid || 0;
  const totalUnpaid = summary?.totalUnpaid || 0;

  const hourlyPct = totalSalary > 0 ? Math.round((totalHourly / totalSalary) * 100) : 0;
  const commissionPct = totalSalary > 0 ? 100 - hourlyPct : 0;
  const paidPct = totalSalary > 0 ? Math.round((totalPaid / totalSalary) * 100) : 0;
  const effectiveHourlyRate =
    summary && summary.totalMinutes > 0
      ? Math.round((summary.totalHourlyPay / summary.totalMinutes) * 60)
      : 0;
  const currentDelta = summary
    ? (summary.currentBucketSalary || 0) - (summary.previousBucketSalary || 0)
    : 0;

  const donutData =
    totalSalary > 0
      ? [
          { name: 'Lương giờ', value: totalHourly, color: '#10B981' },
          { name: 'Hoa hồng', value: totalCommission, color: '#D4AF37' },
        ]
      : [{ name: 'Chưa phát sinh', value: 1, color: '#1E2536' }];

  const topEmployeeChartData = useMemo(
    () =>
      byEmployee.slice(0, 6).map((e) => ({
        ...e,
        shortName:
          e.fullName.length > 16 ? `${e.fullName.slice(0, 15)}…` : e.fullName,
      })),
    [byEmployee]
  );

  const selectedEmployeeName = useMemo(() => {
    if (!employeeId) return '';
    return employees.find((e) => e.id === employeeId)?.fullName || '';
  }, [employeeId, employees]);

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Executive Command Bar */}
      <section className="rounded-2xl bg-gradient-to-b from-[#131826] to-[#0E121C] border border-[#D4AF37]/25 p-4 sm:p-5 space-y-4 shadow-[0_12px_36px_-16px_rgba(0,0,0,0.85)]">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="font-luxury text-xl sm:text-2xl font-bold text-[#F5F2EB] tracking-tight">
                Phân tích & Thống kê quỹ lương
              </h2>
              {selectedEmployeeName && (
                <button
                  type="button"
                  onClick={() => setEmployeeId('')}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#D4AF37]/15 text-[#F9E498] border border-[#D4AF37]/40 hover:bg-[#D4AF37]/25 cursor-pointer"
                >
                  {selectedEmployeeName} ×
                </button>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Theo dõi biến động thu nhập, cơ cấu lương giờ – hoa hồng và tiến độ quyết toán theo{' '}
              {periodMeta.unit}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportExcel}
              disabled={!buckets.length || exporting}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-xs font-semibold text-emerald-300 transition cursor-pointer disabled:opacity-40"
            >
              {exporting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              {exporting ? 'Đang xuất Excel...' : 'Xuất Excel (.xlsx)'}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-medium text-slate-200 transition cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 text-[#F3D57A]" />
              In báo cáo
            </button>
            <button
              type="button"
              onClick={() => fetchStats(true)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 border border-[#D4AF37]/35 text-xs font-semibold text-[#F9E498] transition cursor-pointer disabled:opacity-40"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Cập nhật
            </button>
          </div>
        </div>

        <div className="h-px bg-gradient-to-r from-[#D4AF37]/25 via-white/10 to-transparent" />

        {/* Filter Controls */}
        <div className="flex flex-col lg:flex-row lg:items-center gap-3 lg:justify-between">
          {/* Segmented Granularity Tabs */}
          <div className="inline-grid grid-cols-3 p-1 rounded-xl bg-[#080A10] border border-white/10">
            {PERIOD_OPTIONS.map((opt) => {
              const active = period === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setPeriod(opt.id);
                    setAnchorDate(today);
                  }}
                  className={`px-4 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    active
                      ? 'bg-gradient-to-r from-[#F3D57A] to-[#D4AF37] text-[#090B10] shadow-[0_4px_14px_rgba(212,175,55,0.35)]'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleShift(-1)}
                className="p-2 rounded-xl bg-[#080A10] hover:bg-white/[0.08] border border-white/10 text-slate-300 transition cursor-pointer"
                aria-label="Kỳ trước"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-[#080A10] border border-white/10 text-xs font-medium text-[#F5F2EB] tabular-nums">
                <Calendar className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>{data?.rangeLabel || 'Đang tải...'}</span>
              </div>
              <button
                type="button"
                onClick={() => handleShift(1)}
                disabled={isAtToday}
                className="p-2 rounded-xl bg-[#080A10] hover:bg-white/[0.08] border border-white/10 text-slate-300 transition cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                aria-label="Kỳ sau"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              {!isAtToday && (
                <button
                  type="button"
                  onClick={() => setAnchorDate(today)}
                  className="px-3 py-2 rounded-xl bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 border border-[#D4AF37]/35 text-xs font-semibold text-[#F3D57A] cursor-pointer"
                >
                  Hiện tại
                </button>
              )}
            </div>

            {isManager && !fixedEmployeeId && (
              <div className="sm:w-56">
                <LuxurySelect
                  value={employeeId}
                  onChange={setEmployeeId}
                  placeholder="Tất cả nhân viên"
                  options={[
                    { value: '', label: 'Tất cả nhân viên' },
                    ...employees.map((e) => ({ value: e.id, label: e.fullName })),
                  ]}
                />
              </div>
            )}
          </div>
        </div>
      </section>

      {error && (
        <div className="rounded-xl bg-rose-500/10 border border-rose-400/35 px-4 py-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      <TopLoadingBar active={loading && Boolean(data)} label="Đang cập nhật báo cáo..." />

      {loading && !data ? (
        <LuxuryLoader subtext="Đang tổng hợp báo cáo tài chính" />
      ) : summary ? (
        <div className={`space-y-4 transition-opacity duration-200 ${loading ? 'opacity-60 pointer-events-none' : ''}`}>
          {/* 4 Executive KPI Cards with Embedded Recharts Sparklines */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {/* KPI 1: Tổng quỹ lương */}
            <div className="rounded-2xl bg-gradient-to-b from-[#151B2B] to-[#0E121C] border border-[#D4AF37]/30 p-4 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-400">
                  Tổng lương ({periodMeta.spanLabel})
                </span>
                {summary.growthPercent !== null && (
                  <span
                    className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums ${
                      summary.growthPercent >= 0
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-rose-500/15 text-rose-300'
                    }`}
                  >
                    {summary.growthPercent >= 0 ? (
                      <TrendingUp className="w-3 h-3" />
                    ) : (
                      <TrendingDown className="w-3 h-3" />
                    )}
                    {summary.growthPercent >= 0 ? '+' : ''}
                    {summary.growthPercent}%
                  </span>
                )}
              </div>
              <div>
                <p className="text-2xl font-bold text-[#F9E498] tabular-nums tracking-tight">
                  {formatVND(totalSalary)}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5 truncate tabular-nums">
                  {summary.currentBucketLabel}:{' '}
                  <span className="text-slate-200 font-medium">
                    {formatVND(summary.currentBucketSalary)}
                  </span>
                </p>
              </div>
              <MiniSparkline
                data={buckets}
                dataKey="totalSalary"
                color="#F3D57A"
                gradId="sparkTotal"
              />
            </div>

            {/* KPI 2: Lương theo giờ */}
            <div className="rounded-2xl bg-[#10141F] border border-white/10 p-4 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-400">Lương theo giờ</span>
                <Clock className="w-4 h-4 text-emerald-400/80" />
              </div>
              <div>
                <p className="text-2xl font-bold text-emerald-400 tabular-nums tracking-tight">
                  {formatVND(totalHourly)}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                  {formatMinutes(summary.totalMinutes)} ({summary.totalSessions} ca)
                  {effectiveHourlyRate > 0 ? ` • ${formatCompactVND(effectiveHourlyRate)}/g` : ''}
                </p>
              </div>
              <MiniSparkline
                data={buckets}
                dataKey="hourlyPay"
                color="#10B981"
                gradId="sparkHourly"
              />
            </div>

            {/* KPI 3: Hoa hồng & thưởng */}
            <div className="rounded-2xl bg-[#10141F] border border-white/10 p-4 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-400">Hoa hồng & thưởng</span>
                <Gift className="w-4 h-4 text-[#F3D57A]/80" />
              </div>
              <div>
                <p className="text-2xl font-bold text-[#F5F2EB] tabular-nums tracking-tight">
                  {formatVND(totalCommission)}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                  {summary.totalCommissions} khoản • Chiếm {commissionPct}% quỹ lương
                </p>
              </div>
              <MiniSparkline
                data={buckets}
                dataKey="commission"
                color="#D4AF37"
                gradId="sparkComm"
              />
            </div>

            {/* KPI 4: Tiến độ quyết toán */}
            <div className="rounded-2xl bg-[#10141F] border border-white/10 p-4 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-400">Tiến độ quyết toán</span>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#D4AF37]/15 text-[#F9E498] tabular-nums">
                  {paidPct}%
                </span>
              </div>
              <div>
                <p className="text-2xl font-bold text-[#F5F2EB] tabular-nums tracking-tight">
                  {formatVND(totalPaid)}
                </p>
                <p className="text-[11px] text-amber-300/90 mt-0.5 tabular-nums">
                  Chờ thanh toán: {formatVND(totalUnpaid)}
                </p>
              </div>
              <div className="space-y-1.5 pt-2">
                <div className="h-2.5 rounded-full bg-white/[0.07] overflow-hidden flex">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-500 to-emerald-400 transition-all duration-500"
                    style={{ width: `${paidPct}%` }}
                  />
                  {totalUnpaid > 0 && (
                    <div
                      className="h-full bg-amber-400/50 transition-all duration-500"
                      style={{ width: `${100 - paidPct}%` }}
                    />
                  )}
                </div>
                <div className="flex justify-between text-[10px] text-slate-400 tabular-nums">
                  <span>Đã chi: {formatCompactVND(totalPaid)}</span>
                  <span>Chờ: {formatCompactVND(totalUnpaid)}</span>
                </div>
              </div>
            </div>
          </section>

          {/* Main Analytics Grid: 8 cols Recharts Interactive Chart + 4 cols Donut & Inspector */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Primary Interactive Chart */}
            <section className="lg:col-span-8 rounded-2xl bg-[#10141F] border border-white/10 p-4 sm:p-5 flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-[#F5F2EB]">
                    Biểu đồ quỹ lương theo {periodMeta.unit}
                  </h3>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1 text-[11px] text-slate-400">
                    {chartMode === 'settlement' ? (
                      <>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-sm bg-emerald-400" />
                          Đã thanh toán
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-sm bg-amber-400" />
                          Chờ thanh toán
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-sm bg-emerald-400" />
                          Lương giờ
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-sm bg-[#D4AF37]" />
                          Hoa hồng
                        </span>
                        {chartMode === 'composed' && (
                          <span className="inline-flex items-center gap-1.5">
                            <span className="w-3.5 border-t-2 border-[#F9E498]" />
                            Xu hướng tổng
                          </span>
                        )}
                        {summary.averageSalary > 0 && (
                          <span className="inline-flex items-center gap-1.5 text-[#F3D57A]/90">
                            <span className="w-3.5 border-t border-dashed border-[#F3D57A]/70" />
                            TB: {formatCompactVND(summary.averageSalary)}
                          </span>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {/* 3-Mode Chart Switcher */}
                <div className="inline-flex p-0.5 rounded-xl bg-[#080A10] border border-white/10">
                  {CHART_MODES.map((m) => {
                    const Icon = m.icon;
                    const active = chartMode === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setChartMode(m.id)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                          active
                            ? 'bg-white/10 text-[#F9E498]'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        {m.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Recharts Canvas */}
              <div className="h-[300px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  {chartMode === 'composed' ? (
                    <ComposedChart
                      data={buckets}
                      margin={{ top: 10, right: 10, left: -12, bottom: 4 }}
                      onClick={(state) => {
                        if (state?.activePayload?.[0]?.payload?.key) {
                          setSelectedKey(state.activePayload[0].payload.key);
                        }
                      }}
                    >
                      <defs>
                        <linearGradient id="rcHourly" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#34D399" />
                          <stop offset="100%" stopColor="#059669" />
                        </linearGradient>
                        <linearGradient id="rcComm" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#F9E498" />
                          <stop offset="100%" stopColor="#C89B2B" />
                        </linearGradient>
                      </defs>
                      <CartesianGrid
                        strokeDasharray="3 4"
                        vertical={false}
                        stroke="rgba(255,255,255,0.06)"
                      />
                      <XAxis
                        dataKey="label"
                        scale="band"
                        axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
                        tickLine={false}
                        tick={{ fill: '#94A3B8', fontSize: 11 }}
                      />
                      <YAxis
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: '#64748B', fontSize: 11 }}
                        tickFormatter={formatCompactVND}
                      />
                      <Tooltip
                        content={<ChartTooltip />}
                        cursor={{ fill: 'rgba(212, 175, 55, 0.08)', radius: 8 }}
                      />
                      {summary.averageSalary > 0 && (
                        <ReferenceLine
                          y={summary.averageSalary}
                          stroke="rgba(243, 213, 122, 0.55)"
                          strokeDasharray="5 4"
                        />
                      )}
                      <Bar
                        dataKey="hourlyPay"
                        stackId="salary"
                        fill="url(#rcHourly)"
                        maxBarSize={32}
                        radius={[0, 0, 4, 4]}
                      />
                      <Bar
                        dataKey="commission"
                        stackId="salary"
                        fill="url(#rcComm)"
                        maxBarSize={32}
                        radius={[6, 6, 0, 0]}
                      />
                      <Line
                        type="monotone"
                        dataKey="totalSalary"
                        stroke="#F9E498"
                        strokeWidth={2}
                        dot={{ r: 3, fill: '#10141F', stroke: '#F9E498', strokeWidth: 2 }}
                        activeDot={{ r: 5.5, fill: '#F9E498', stroke: '#090B10', strokeWidth: 2 }}
                      />
                    </ComposedChart>
                  ) : chartMode === 'area' ? (
                    <AreaChart
                      data={buckets}
                      margin={{ top: 10, right: 10, left: -12, bottom: 4 }}
                      onClick={(state) => {
                        if (state?.activePayload?.[0]?.payload?.key) {
                          setSelectedKey(state.activePayload[0].payload.key);
                        }
                      }}
                    >
                      <defs>
                        <linearGradient id="areaHourly" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#10B981" stopOpacity={0.42} />
                          <stop offset="100%" stopColor="#10B981" stopOpacity={0.02} />
                        </linearGradient>
                        <linearGradient id="areaComm" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#D4AF37" stopOpacity={0.42} />
                          <stop offset="100%" stopColor="#D4AF37" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid
                        strokeDasharray="3 4"
                        vertical={false}
                        stroke="rgba(255,255,255,0.06)"
                      />
                      <XAxis
                        dataKey="label"
                        scale="band"
                        axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
                        tickLine={false}
                        tick={{ fill: '#94A3B8', fontSize: 11 }}
                      />
                      <YAxis
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: '#64748B', fontSize: 11 }}
                        tickFormatter={formatCompactVND}
                      />
                      <Tooltip
                        content={<ChartTooltip />}
                        cursor={{ stroke: 'rgba(212, 175, 55, 0.45)', strokeDasharray: '3 3' }}
                      />
                      <Area
                        type="monotone"
                        dataKey="hourlyPay"
                        stackId="1"
                        stroke="#10B981"
                        strokeWidth={2}
                        fill="url(#areaHourly)"
                      />
                      <Area
                        type="monotone"
                        dataKey="commission"
                        stackId="1"
                        stroke="#F3D57A"
                        strokeWidth={2}
                        fill="url(#areaComm)"
                      />
                    </AreaChart>
                  ) : (
                    <BarChart
                      data={buckets}
                      margin={{ top: 10, right: 10, left: -12, bottom: 4 }}
                      onClick={(state) => {
                        if (state?.activePayload?.[0]?.payload?.key) {
                          setSelectedKey(state.activePayload[0].payload.key);
                        }
                      }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 4"
                        vertical={false}
                        stroke="rgba(255,255,255,0.06)"
                      />
                      <XAxis
                        dataKey="label"
                        scale="band"
                        axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
                        tickLine={false}
                        tick={{ fill: '#94A3B8', fontSize: 11 }}
                      />
                      <YAxis
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: '#64748B', fontSize: 11 }}
                        tickFormatter={formatCompactVND}
                      />
                      <Tooltip
                        content={<ChartTooltip />}
                        cursor={{ fill: 'rgba(212, 175, 55, 0.08)', radius: 8 }}
                      />
                      <Bar
                        dataKey="paidAmount"
                        fill="#10B981"
                        maxBarSize={22}
                        radius={[5, 5, 0, 0]}
                      />
                      <Bar
                        dataKey="unpaidAmount"
                        fill="#F59E0B"
                        maxBarSize={22}
                        radius={[5, 5, 0, 0]}
                      />
                    </BarChart>
                  )}
                </ResponsiveContainer>
              </div>
            </section>

            {/* Right Column: Period Inspector + Recharts Donut */}
            <aside className="lg:col-span-4 flex flex-col gap-4">
              {/* Selected Period Inspector */}
              <div className="rounded-2xl bg-gradient-to-b from-[#151B2B] to-[#0E121C] border border-[#D4AF37]/30 p-4 sm:p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-[#F3D57A]">
                      {activeBucket?.fullLabel || 'Chi tiết kỳ'}
                    </p>
                    <p className="text-2xl font-bold text-[#F5F2EB] tabular-nums mt-0.5">
                      {formatVND(activeBucket?.totalSalary || 0)}
                    </p>
                  </div>
                  {activeBucket && activeBucket.totalSalary > 0 && (
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium ${
                        activeBucket.unpaidAmount === 0
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-amber-500/15 text-amber-300'
                      }`}
                    >
                      {activeBucket.unpaidAmount === 0 ? (
                        <>
                          <CheckCircle2 className="w-3 h-3" /> Đã chi
                        </>
                      ) : (
                        <>
                          <Hourglass className="w-3 h-3" /> Chờ chi
                        </>
                      )}
                    </span>
                  )}
                </div>

                <div className="h-px bg-white/[0.08]" />

                <dl className="space-y-2 text-xs tabular-nums">
                  <div className="flex items-center justify-between">
                    <dt className="text-slate-400">
                      Lương giờ ({formatMinutes(activeBucket?.totalMinutes || 0)})
                    </dt>
                    <dd className="font-semibold text-emerald-400">
                      {formatVND(activeBucket?.hourlyPay || 0)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-slate-400">
                      Hoa hồng ({activeBucket?.commissionsCount || 0} khoản)
                    </dt>
                    <dd className="font-semibold text-[#F3D57A]">
                      {formatVND(activeBucket?.commission || 0)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-slate-400">Số ca chấm công</dt>
                    <dd className="font-medium text-slate-200">
                      {activeBucket?.sessionsCount || 0} ca
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-slate-400">Chờ thanh toán</dt>
                    <dd className="font-medium text-amber-300">
                      {formatVND(activeBucket?.unpaidAmount || 0)}
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Interactive Recharts Donut */}
              <div className="rounded-2xl bg-[#10141F] border border-white/10 p-4 sm:p-5 flex-1 flex flex-col justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#F5F2EB]">Cơ cấu thu nhập</h3>
                <div className="flex items-center gap-3">
                  <div className="relative w-32 h-32 shrink-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={donutData}
                          dataKey="value"
                          innerRadius={38}
                          outerRadius={54}
                          paddingAngle={totalSalary > 0 ? 3 : 0}
                          stroke="none"
                        >
                          {donutData.map((entry) => (
                            <Cell key={entry.name} fill={entry.color} />
                          ))}
                        </Pie>
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                      <span className="text-[10px] text-slate-400">TB/{periodMeta.unit}</span>
                      <span className="text-xs font-bold text-[#F9E498] tabular-nums">
                        {formatCompactVND(summary.averageSalary)}
                      </span>
                    </div>
                  </div>

                  <div className="flex-1 space-y-2.5 text-xs">
                    <div>
                      <div className="flex items-center justify-between text-slate-200">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-emerald-400" />
                          Lương giờ
                        </span>
                        <span className="font-bold tabular-nums">{hourlyPct}%</span>
                      </div>
                      <p className="text-[11px] text-slate-400 pl-3.5 tabular-nums">
                        {formatVND(totalHourly)}
                      </p>
                    </div>
                    <div>
                      <div className="flex items-center justify-between text-slate-200">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-[#D4AF37]" />
                          Hoa hồng
                        </span>
                        <span className="font-bold tabular-nums">{commissionPct}%</span>
                      </div>
                      <p className="text-[11px] text-slate-400 pl-3.5 tabular-nums">
                        {formatVND(totalCommission)}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </aside>
          </div>

          {/* 3-Column Analytical Insights Strip */}
          <section className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <div className="rounded-2xl bg-[#10141F] border border-white/10 p-4 flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center shrink-0">
                <Award className="w-5 h-5 text-[#F9E498]" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-slate-400">Đỉnh cao nhất ({periodMeta.spanLabel})</p>
                <p className="text-base font-bold text-[#F5F2EB] tabular-nums truncate">
                  {summary.peakBucket ? formatVND(summary.peakBucket.totalSalary) : 'Chưa phát sinh'}
                </p>
                {summary.peakBucket && (
                  <p className="text-[11px] text-[#F3D57A]/90 truncate">
                    {summary.peakBucket.label}
                  </p>
                )}
              </div>
            </div>

            <div className="rounded-2xl bg-[#10141F] border border-white/10 p-4 flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center shrink-0">
                <BarChart3 className="w-5 h-5 text-emerald-400" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-slate-400">
                  Mức bình quân / {periodMeta.unit} có lương
                </p>
                <p className="text-base font-bold text-[#F5F2EB] tabular-nums">
                  {formatVND(summary.averageSalary)}
                </p>
                <p className="text-[11px] text-slate-400 tabular-nums">
                  Hoạt động {summary.activeBucketsCount}/{buckets.length} {periodMeta.unit}
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-[#10141F] border border-white/10 p-4 flex items-center gap-3.5">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                  currentDelta >= 0
                    ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-400'
                    : 'bg-rose-500/15 border-rose-400/30 text-rose-400'
                }`}
              >
                {currentDelta >= 0 ? (
                  <TrendingUp className="w-5 h-5" />
                ) : (
                  <TrendingDown className="w-5 h-5" />
                )}
              </div>
              <div className="min-w-0">
                <p className="text-xs text-slate-400">Biến động kỳ gần nhất</p>
                <p
                  className={`text-base font-bold tabular-nums ${
                    currentDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {currentDelta >= 0 ? '+' : ''}
                  {formatVND(currentDelta)}
                </p>
                <p className="text-[11px] text-slate-400 tabular-nums">
                  So với {periodMeta.unit} trước ({formatCompactVND(summary.previousBucketSalary)})
                </p>
              </div>
            </div>
          </section>

          {/* Manager Employee Comparison: Horizontal BarChart + Ranking Table */}
          {isManager && !activeEmployeeId && byEmployee.length > 0 && (
            <section className="rounded-2xl bg-[#10141F] border border-white/10 overflow-hidden">
              <div className="px-4 sm:px-5 py-4 border-b border-white/[0.07] flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-[#F5F2EB] flex items-center gap-2">
                    <Users className="w-4 h-4 text-[#D4AF37]" />
                    So sánh quỹ lương theo nhân viên ({byEmployee.length})
                  </h3>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Nhấp vào từng nhân viên để xem biểu đồ phân tích riêng
                  </p>
                </div>
                <span className="text-xs text-slate-400 tabular-nums">{data?.rangeLabel}</span>
              </div>

              {topEmployeeChartData.length > 1 && (
                <div className="px-4 sm:px-5 pt-4 pb-2 border-b border-white/[0.06]">
                  <div style={{ height: `${Math.max(topEmployeeChartData.length * 42, 130)}px` }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={topEmployeeChartData}
                        layout="vertical"
                        margin={{ top: 0, right: 20, left: 10, bottom: 0 }}
                      >
                        <CartesianGrid
                          strokeDasharray="3 4"
                          horizontal={false}
                          stroke="rgba(255,255,255,0.06)"
                        />
                        <XAxis
                          type="number"
                          axisLine={false}
                          tickLine={false}
                          tick={{ fill: '#64748B', fontSize: 11 }}
                          tickFormatter={formatCompactVND}
                        />
                        <YAxis
                          type="category"
                          dataKey="shortName"
                          width={118}
                          axisLine={false}
                          tickLine={false}
                          tick={{ fill: '#E2E8F0', fontSize: 12 }}
                        />
                        <Tooltip
                          cursor={{ fill: 'rgba(212,175,55,0.07)' }}
                          formatter={(val, name) => [
                            formatVND(val),
                            name === 'hourlyPay' ? 'Lương giờ' : 'Hoa hồng',
                          ]}
                          contentStyle={{
                            backgroundColor: '#0B0F19',
                            border: '1px solid rgba(212,175,55,0.35)',
                            borderRadius: 12,
                            fontSize: 12,
                          }}
                        />
                        <Bar
                          dataKey="hourlyPay"
                          stackId="emp"
                          fill="#10B981"
                          barSize={18}
                          radius={[0, 0, 0, 0]}
                        />
                        <Bar
                          dataKey="commission"
                          stackId="emp"
                          fill="#D4AF37"
                          barSize={18}
                          radius={[0, 6, 6, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-white/[0.07] text-[11px] text-slate-400 bg-white/[0.02]">
                      <th className="py-2.5 pl-4 sm:pl-5 pr-3 font-medium">Nhân viên</th>
                      <th className="py-2.5 px-3 font-medium text-right">Giờ làm</th>
                      <th className="py-2.5 px-3 font-medium text-right">Lương giờ</th>
                      <th className="py-2.5 px-3 font-medium text-right">Hoa hồng</th>
                      <th className="py-2.5 px-3 font-medium text-right">Tổng lương</th>
                      <th className="py-2.5 pl-3 pr-4 sm:pr-5 font-medium text-right w-36">
                        Tỷ trọng
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05] tabular-nums">
                    {byEmployee.map((emp, idx) => {
                      const sharePct =
                        totalSalary > 0 ? Math.round((emp.totalSalary / totalSalary) * 100) : 0;
                      return (
                        <tr
                          key={emp.employeeId}
                          onClick={() => setEmployeeId(emp.employeeId)}
                          className="hover:bg-white/[0.04] transition cursor-pointer"
                        >
                          <td className="py-3 pl-4 sm:pl-5 pr-3">
                            <div className="flex items-center gap-2.5">
                              <span
                                className={`w-6 h-6 rounded-lg text-[11px] font-bold flex items-center justify-center shrink-0 ${
                                  idx === 0
                                    ? 'bg-[#D4AF37]/25 text-[#F9E498]'
                                    : 'bg-white/[0.06] text-slate-400'
                                }`}
                              >
                                {idx + 1}
                              </span>
                              <div>
                                <p className="font-semibold text-[#F5F2EB]">{emp.fullName}</p>
                                <p className="text-[11px] text-slate-500">
                                  Chờ chi: {formatVND(emp.unpaidAmount)}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-3 text-right text-slate-300">
                            {formatMinutes(emp.totalMinutes)}
                          </td>
                          <td className="py-3 px-3 text-right text-emerald-400">
                            {formatVND(emp.hourlyPay)}
                          </td>
                          <td className="py-3 px-3 text-right text-[#F3D57A]">
                            {formatVND(emp.commission)}
                          </td>
                          <td className="py-3 px-3 text-right font-bold text-[#F5F2EB]">
                            {formatVND(emp.totalSalary)}
                          </td>
                          <td className="py-3 pl-3 pr-4 sm:pr-5">
                            <div className="flex items-center justify-end gap-2">
                              <div className="w-16 h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-[#D4AF37]"
                                  style={{ width: `${Math.max(sharePct, 4)}%` }}
                                />
                              </div>
                              <span className="text-[11px] text-slate-300 w-8 text-right">
                                {sharePct}%
                              </span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Detailed Financial Ledger Table */}
          <section className="rounded-2xl bg-[#10141F] border border-white/10 overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 border-b border-white/[0.07] flex flex-wrap items-center justify-between gap-2.5">
              <h3 className="text-sm font-semibold text-[#F5F2EB]">
                Sổ chi tiết theo {periodMeta.unit} ({tableRows.length})
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex p-0.5 rounded-lg bg-[#080A10] border border-white/10">
                  {STATUS_FILTERS.map((sf) => (
                    <button
                      key={sf.id}
                      type="button"
                      onClick={() => setStatusFilter(sf.id)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition cursor-pointer ${
                        statusFilter === sf.id
                          ? 'bg-[#D4AF37]/20 text-[#F9E498]'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {sf.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setSortBy((s) =>
                      s === 'date' ? 'amount' : s === 'amount' ? 'minutes' : 'date'
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-[11px] font-medium text-slate-300 cursor-pointer"
                >
                  <ArrowUpDown className="w-3 h-3 text-[#F3D57A]" />
                  {sortBy === 'date'
                    ? 'Mới nhất'
                    : sortBy === 'amount'
                      ? 'Lương cao nhất'
                      : 'Giờ nhiều nhất'}
                </button>
              </div>
            </div>

            {tableRows.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                Không có kỳ nào khớp với bộ lọc hiện tại.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-white/[0.07] text-[11px] text-slate-400 bg-white/[0.02]">
                      <th className="py-2.5 pl-4 sm:pl-5 pr-3 font-medium">Kỳ thời gian</th>
                      <th className="py-2.5 px-3 font-medium text-right">Giờ làm</th>
                      <th className="py-2.5 px-3 font-medium text-right">Lương giờ</th>
                      <th className="py-2.5 px-3 font-medium text-right">Hoa hồng</th>
                      <th className="py-2.5 px-3 font-medium text-right w-44">Tổng lương</th>
                      <th className="py-2.5 pl-3 pr-4 sm:pr-5 font-medium text-right">
                        Trạng thái
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05] tabular-nums">
                    {tableRows.map((b) => {
                      const isSelected = activeBucket?.key === b.key;
                      const relPct =
                        b.totalSalary > 0
                          ? Math.max(Math.round((b.totalSalary / maxBucketSalary) * 100), 4)
                          : 0;
                      return (
                        <tr
                          key={b.key}
                          onClick={() => setSelectedKey(b.key)}
                          className={`transition cursor-pointer ${
                            isSelected ? 'bg-[#D4AF37]/[0.09]' : 'hover:bg-white/[0.03]'
                          }`}
                        >
                          <td className="py-3 pl-4 sm:pl-5 pr-3 font-medium text-[#F5F2EB] whitespace-nowrap">
                            {b.fullLabel}
                          </td>
                          <td className="py-3 px-3 text-right text-slate-300 whitespace-nowrap">
                            {b.totalMinutes > 0 ? formatMinutes(b.totalMinutes) : '—'}
                          </td>
                          <td className="py-3 px-3 text-right text-emerald-400 whitespace-nowrap">
                            {b.hourlyPay > 0 ? formatVND(b.hourlyPay) : '—'}
                          </td>
                          <td className="py-3 px-3 text-right text-[#F3D57A] whitespace-nowrap">
                            {b.commission > 0 ? formatVND(b.commission) : '—'}
                          </td>
                          <td className="py-3 px-3 text-right whitespace-nowrap">
                            <div className="flex flex-col items-end gap-1">
                              <span
                                className={`font-bold ${
                                  b.totalSalary > 0 ? 'text-[#F9E498]' : 'text-slate-500'
                                }`}
                              >
                                {formatVND(b.totalSalary)}
                              </span>
                              {relPct > 0 && (
                                <div className="w-24 h-1 rounded-full bg-white/[0.07] overflow-hidden">
                                  <div
                                    className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-[#D4AF37]"
                                    style={{ width: `${relPct}%` }}
                                  />
                                </div>
                              )}
                            </div>
                          </td>
                          <td className="py-3 pl-3 pr-4 sm:pr-5 text-right whitespace-nowrap">
                            {b.totalSalary === 0 ? (
                              <span className="text-[11px] text-slate-500">Không phát sinh</span>
                            ) : b.unpaidAmount === 0 ? (
                              <span className="inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/15 text-emerald-300">
                                Đã thanh toán
                              </span>
                            ) : b.paidAmount === 0 ? (
                              <span className="inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-amber-500/15 text-amber-300">
                                Chờ thanh toán
                              </span>
                            ) : (
                              <span className="inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-sky-500/15 text-sky-300">
                                Trả một phần
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-[#D4AF37]/25 bg-white/[0.03] font-bold text-[#F5F2EB] tabular-nums">
                      <td className="py-3 pl-4 sm:pl-5 pr-3 whitespace-nowrap">Tổng cộng</td>
                      <td className="py-3 px-3 text-right text-slate-200 whitespace-nowrap">
                        {formatMinutes(summary.totalMinutes)}
                      </td>
                      <td className="py-3 px-3 text-right text-emerald-400 whitespace-nowrap">
                        {formatVND(totalHourly)}
                      </td>
                      <td className="py-3 px-3 text-right text-[#F3D57A] whitespace-nowrap">
                        {formatVND(totalCommission)}
                      </td>
                      <td className="py-3 px-3 text-right text-[#F9E498] whitespace-nowrap">
                        {formatVND(totalSalary)}
                      </td>
                      <td className="py-3 pl-3 pr-4 sm:pr-5 text-right text-xs font-medium text-slate-300 whitespace-nowrap">
                        Đã chi {paidPct}%
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </section>
        </div>
      ) : null}
    </div>
  );
}
