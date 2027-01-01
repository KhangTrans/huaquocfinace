export function formatVND(amount) {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0);
}

export function formatMinutes(minutes) {
  const mins = Number(minutes) || 0;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m} phút`;
  if (m === 0) return `${h} giờ`;
  return `${h}g ${m}p`;
}

export function formatTimeVN(isoString) {
  if (!isoString) return '—';
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(new Date(isoString));
}

export function formatDateTimeVN(isoString) {
  if (!isoString) return '—';
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(isoString));
}

export function todayVN() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  return `${parts.find((p) => p.type === 'year').value}-${parts.find((p) => p.type === 'month').value}-${parts.find((p) => p.type === 'day').value}`;
}

export function getWeekRangeVN(ymd) {
  const target = ymd || todayVN();
  const [y, m, d] = target.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dayOfWeek = dt.getUTCDay(); // 0 = CN, 1 = T2, ..., 6 = T7
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;

  const monday = new Date(dt);
  monday.setUTCDate(dt.getUTCDate() + diffToMonday);
  const sunday = new Date(monday);
  sunday.setUTCDate(monday.getUTCDate() + 6);

  const fmt = (dateObj) =>
    `${dateObj.getUTCFullYear()}-${String(dateObj.getUTCMonth() + 1).padStart(2, '0')}-${String(
      dateObj.getUTCDate()
    ).padStart(2, '0')}`;

  return { start: fmt(monday), end: fmt(sunday) };
}

export function formatPayoutCycleLabel(cycle) {
  if (cycle === 'WEEKLY') return 'Trả theo tuần';
  if (cycle === 'DAILY') return 'Trả theo ngày';
  return 'Trả theo tháng';
}

export function formatPayoutCycleShort(cycle) {
  if (cycle === 'WEEKLY') return 'Tuần';
  if (cycle === 'DAILY') return 'Ngày';
  return 'Tháng';
}

export function formatPayoutBadge(payout) {
  if (payout?.payoutScope === 'BONUS_ONLY') return 'Bonus ngày';
  if (payout?.payoutType === 'WEEKLY') return 'Lương tuần';
  if (payout?.payoutType === 'DAILY') return 'Lương ngày';
  return 'Lương tháng';
}
