import { useState } from 'react';
import { Lock, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import LuxuryLoader from '../components/LuxuryLoader';

export default function LoginPage() {
  const { login } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(username, password);
    } catch (err) {
      setError(err.response?.data?.message || 'Đăng nhập thất bại. Vui lòng kiểm tra lại tài khoản.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-dvh flex flex-col justify-center bg-[#0B0E14] px-4 py-8">
      <div className="w-full max-w-sm mx-auto space-y-6">
        <div className="flex flex-col items-center text-center">
          <img
            src="/logo.png"
            alt="Hứa Quốc Finance"
            className="w-14 h-14 rounded-2xl object-cover border border-white/15 mb-3.5"
          />
          <h1 className="text-xl font-bold text-[#F4F4F5] tracking-tight">
            Hứa Quốc Finance
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Chấm công, quản lý hồ sơ và thanh toán lương
          </p>
        </div>

        <div className="rounded-2xl bg-[#121620] border border-white/10 p-6">
          <h2 className="text-sm font-semibold text-[#F4F4F5] mb-5">Đăng nhập tài khoản</h2>

          {error && (
            <div
              role="alert"
              className="mb-4 rounded-xl bg-rose-500/12 border border-rose-500/35 px-3.5 py-2.5 text-xs text-rose-200"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="login-username"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Tên đăng nhập
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="login-username"
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Nhập tên đăng nhập"
                  required
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl luxury-input"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Mật khẩu
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Nhập mật khẩu"
                  required
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl luxury-input"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl gold-btn font-semibold text-sm disabled:opacity-65 cursor-pointer mt-1"
            >
              {submitting ? <LuxuryLoader compact /> : 'Đăng nhập'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
