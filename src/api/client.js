import axios from 'axios';
import { buildCacheKey, getCachedEntry, invalidateCache, setCachedEntry } from './cache';

export const API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');
const SERVER_ORIGIN = API_BASE.startsWith('http') ? API_BASE.replace(/\/api$/, '') : '';

const api = axios.create({
  baseURL: API_BASE,
});

export function resolveMediaUrl(path) {
  if (!path) return '';
  if (path.startsWith('http') || path.startsWith('data:')) return path;
  return `${SERVER_ORIGIN}${path}`;
}

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Tự động xóa cache khi có thao tác ghi (POST / PATCH / PUT / DELETE) để dữ liệu luôn mới nhất
api.interceptors.response.use((response) => {
  const method = (response.config?.method || 'get').toLowerCase();
  if (['post', 'patch', 'put', 'delete'].includes(method)) {
    invalidateCache();
  }
  return response;
});

/**
 * Gọi GET có cache (in-memory + sessionStorage):
 * - Nếu cache còn hạn (ttlMs) và không force -> trả về ngay lập tức, không gọi lại server
 * - Nếu force = true hoặc hết hạn -> gọi server rồi lưu cache mới
 */
export async function cachedGet(url, { params, ttlMs = 60_000, force = false } = {}) {
  const key = buildCacheKey(url, params);
  if (!force) {
    const cached = getCachedEntry(key, ttlMs);
    if (cached && cached.isFresh) {
      return { data: cached.data, fromCache: true };
    }
  }
  const res = await api.get(url, { params });
  setCachedEntry(key, res.data);
  return { data: res.data, fromCache: false };
}

export { buildCacheKey, getCachedEntry, setCachedEntry, invalidateCache };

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

export default api;
