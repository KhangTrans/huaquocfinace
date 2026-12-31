const STORAGE_PREFIX = 'hqf_cache_v1:';
const memoryCache = new Map();

function getUserScope() {
  try {
    const token = localStorage.getItem('token') || '';
    // Dùng 12 ký tự cuối của JWT để tách cache giữa các tài khoản khác nhau
    return token ? token.slice(-12) : 'anon';
  } catch {
    return 'anon';
  }
}

export function buildCacheKey(url, params = {}) {
  const scope = getUserScope();
  const entries = Object.entries(params || {})
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .sort(([a], [b]) => a.localeCompare(b));
  const qs = entries.map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join('&');
  return `${scope}:${url}${qs ? `?${qs}` : ''}`;
}

export function getCachedEntry(key, ttlMs = 60_000) {
  const now = Date.now();
  let entry = memoryCache.get(key);

  if (!entry) {
    try {
      const raw = sessionStorage.getItem(STORAGE_PREFIX + key);
      if (raw) {
        entry = JSON.parse(raw);
        memoryCache.set(key, entry);
      }
    } catch {
      entry = null;
    }
  }

  if (!entry) return null;
  return {
    data: entry.data,
    updatedAt: entry.updatedAt,
    isFresh: now - entry.updatedAt < ttlMs,
  };
}

export function setCachedEntry(key, data) {
  const entry = { data, updatedAt: Date.now() };
  memoryCache.set(key, entry);
  try {
    sessionStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(entry));
  } catch {
    // Bỏ qua nếu sessionStorage đầy (quota exceeded)
  }
}

export function invalidateCache(urlPrefix = '') {
  if (!urlPrefix) {
    memoryCache.clear();
    try {
      const toRemove = [];
      for (let i = 0; i < sessionStorage.length; i += 1) {
        const k = sessionStorage.key(i);
        if (k && k.startsWith(STORAGE_PREFIX)) toRemove.push(k);
      }
      toRemove.forEach((k) => sessionStorage.removeItem(k));
    } catch {
      // ignore
    }
    return;
  }

  for (const k of memoryCache.keys()) {
    if (k.includes(`:${urlPrefix}`)) {
      memoryCache.delete(k);
    }
  }
  try {
    const toRemove = [];
    for (let i = 0; i < sessionStorage.length; i += 1) {
      const k = sessionStorage.key(i);
      if (k && k.startsWith(STORAGE_PREFIX) && k.includes(`:${urlPrefix}`)) {
        toRemove.push(k);
      }
    }
    toRemove.forEach((k) => sessionStorage.removeItem(k));
  } catch {
    // ignore
  }
}
