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

export default api;
