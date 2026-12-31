import { createContext, useContext, useEffect, useState } from 'react';
import api, {
  buildCacheKey,
  cachedGet,
  getCachedEntry,
  invalidateCache,
  setCachedEntry,
} from '@/services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const token = localStorage.getItem('token');
    if (!token) return null;
    const cached = getCachedEntry(buildCacheKey('/auth/me'), 5 * 60_000);
    return cached?.data?.user || null;
  });
  const [loading, setLoading] = useState(() => {
    const token = localStorage.getItem('token');
    if (!token) return false;
    const cached = getCachedEntry(buildCacheKey('/auth/me'), 5 * 60_000);
    return !cached?.data?.user;
  });

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      setLoading(false);
      return;
    }
    cachedGet('/auth/me', { ttlMs: 5 * 60_000 })
      .then((res) => setUser(res.data.user))
      .catch(() => {
        localStorage.removeItem('token');
        invalidateCache();
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  async function login(username, password) {
    invalidateCache();
    const res = await api.post('/auth/login', { username, password });
    localStorage.setItem('token', res.data.token);
    setCachedEntry(buildCacheKey('/auth/me'), { user: res.data.user });
    setUser(res.data.user);
    return res.data.user;
  }

  function logout() {
    invalidateCache();
    localStorage.removeItem('token');
    setUser(null);
  }

  async function refreshUser() {
    const res = await cachedGet('/auth/me', { force: true });
    setUser(res.data.user);
    return res.data.user;
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
