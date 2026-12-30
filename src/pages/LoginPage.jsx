import { useState } from 'react';
import { Crown, Lock, User } from 'lucide-react';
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
      setError(err.response?.data?.message || 'Đăng nhập thất bại');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-dvh flex flex-col justify-center bg-[#090B10] px-4 py-8 relative overflow-hidden">
      {/* Ánh sáng vàng sang trọng nền sau */}
      <div className="pointer-events-none absolute -top-24 left-1/2 w-[420px] h-[420px] rounded-full bg-[#D4AF37]/14 blur-3xl animate-float-glow" />

      <div className="w-full max-w-md mx-auto relative z-10">
        <div className="flex flex-col items-center text-center mb-7 animate-fade-up">
          <div className="w-20 h-20 rounded-2xl overflow-hidden border border-[#D4AF37]/50 shadow-[0_10px_30px_rgba(212,175,55,0.28)] mb-4">
            <img src="/logo.png" alt="HQFince Logo" className="w-full h-full object-cover" />
          </div>
          <h1 className="font-luxury text-3xl font-bold gold-text tracking-wide">
            HQFince
          </h1>
          <p className="text-xs uppercase tracking-[0.22em] text-slate-400 mt-1.5">
            Chấm công • Hoa hồng • Quản trị lương
          </p>
        </div>

        <div className="black-card rounded-3xl p-6 sm:p-8 animate-fade-up" style={{ animationDelay: '90ms' }}>
          <h2 className="text-base font-semibold text-[#F5F2EB] mb-5">Đăng nhập hệ thống</h2>

          {error && (
            <div className="mb-4 rounded-xl bg-rose-950/70 border border-rose-500/40 px-4 py-3 text-sm text-rose-200">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium uppercase tracking-wider text-slate-400 mb-1.5">
                Tài khoản
              </label>
              <div className="relative">
                <User className="w-5 h-5 text-[#D4AF37]/70 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Nhập tên đăng nhập"
                  required
                  className="w-full pl-11 pr-4 py-3.5 rounded-xl luxury-input"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium uppercase tracking-wider text-slate-400 mb-1.5">
                Mật khẩu
              </label>
              <div className="relative">
                <Lock className="w-5 h-5 text-[#D4AF37]/70 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Nhập mật khẩu"
                  required
                  className="w-full pl-11 pr-4 py-3.5 rounded-xl luxury-input"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-xl gold-btn font-bold text-base active:scale-[0.99] disabled:opacity-75 transition cursor-pointer mt-2"
            >
              {submitting ? <LuxuryLoader compact /> : 'Đăng nhập'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
