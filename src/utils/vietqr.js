export const VIETNAM_BANKS = [
  { value: 'VCB', label: 'Vietcombank (VCB)', sublabel: 'Ngân hàng TMCP Ngoại thương VN' },
  { value: 'TCB', label: 'Techcombank (TCB)', sublabel: 'Ngân hàng TMCP Kỹ thương VN' },
  { value: 'MB', label: 'MB Bank (MB)', sublabel: 'Ngân hàng TMCP Quân đội' },
  { value: 'ACB', label: 'ACB', sublabel: 'Ngân hàng TMCP Á Châu' },
  { value: 'BIDV', label: 'BIDV', sublabel: 'Ngân hàng TMCP Đầu tư & Phát triển VN' },
  { value: 'ICB', label: 'VietinBank (ICB)', sublabel: 'Ngân hàng TMCP Công thương VN' },
  { value: 'VPB', label: 'VPBank (VPB)', sublabel: 'Ngân hàng TMCP Việt Nam Thịnh Vượng' },
  { value: 'TPB', label: 'TPBank (TPB)', sublabel: 'Ngân hàng TMCP Tiên Phong' },
  { value: 'STB', label: 'Sacombank (STB)', sublabel: 'Ngân hàng TMCP Sài Gòn Thương Tín' },
  { value: 'VBA', label: 'Agribank (VBA)', sublabel: 'Ngân hàng NN & PTNT Việt Nam' },
  { value: 'VIB', label: 'VIB', sublabel: 'Ngân hàng TMCP Quốc tế VN' },
  { value: 'HDB', label: 'HDBank (HDB)', sublabel: 'Ngân hàng TMCP Phát triển TP.HCM' },
  { value: 'SHB', label: 'SHB', sublabel: 'Ngân hàng TMCP Sài Gòn - Hà Nội' },
  { value: 'OCB', label: 'OCB', sublabel: 'Ngân hàng TMCP Phương Đông' },
  { value: 'MSB', label: 'MSB', sublabel: 'Ngân hàng TMCP Hàng Hải VN' },
  { value: 'LPB', label: 'LPBank (LPB)', sublabel: 'Ngân hàng TMCP Lộc Phát VN' },
  { value: 'EIB', label: 'Eximbank (EIB)', sublabel: 'Ngân hàng TMCP Xuất Nhập khẩu VN' },
  { value: 'SEAB', label: 'SeABank (SEAB)', sublabel: 'Ngân hàng TMCP Đông Nam Á' },
  { value: 'CAKE', label: 'CAKE by VPBank', sublabel: 'Ngân hàng số CAKE' },
  { value: 'TIMO', label: 'Timo by BVBank', sublabel: 'Ngân hàng số Timo' },
];

export function getBankLabel(code) {
  if (!code) return '';
  const found = VIETNAM_BANKS.find((b) => b.value === code);
  return found ? found.label : code;
}

function removeVietnameseTones(str = '') {
  return String(str)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^a-zA-Z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildVietQRUrl({ bankCode, accountNumber, accountName, amount, description }) {
  if (!bankCode || !accountNumber) return '';
  const safeAmount = Math.max(0, Math.round(Number(amount) || 0));
  const params = new URLSearchParams();
  if (safeAmount > 0) params.set('amount', String(safeAmount));
  if (description) params.set('addInfo', removeVietnameseTones(description).slice(0, 60));
  if (accountName) params.set('accountName', removeVietnameseTones(accountName).toUpperCase());

  return `https://img.vietqr.io/image/${encodeURIComponent(bankCode)}-${encodeURIComponent(
    accountNumber
  )}-compact2.png?${params.toString()}`;
}
