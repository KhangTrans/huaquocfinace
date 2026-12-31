import { useState } from 'react';
import { Lock, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import LuxuryLoader from '../components/LuxuryLoader';
import {
  FallingMoneyBackground,
  PerimeterRunningCat,
} from '../components/LoginSceneEffects';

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
    <div
      className="min-h-dvh flex flex-col justify-center px-4 py-8 relative overflow-hidden bg-[#1A160D] bg-cover bg-center bg-no-repeat"
      style={{ backgroundImage: "url('/login-bg.jpg')" }}
    >
      {/* Lớp phủ ấm cực nhẹ giữ trọn màu tranh và giúp form nổi bật */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/25 via-black/20 to-black/35 z-0"
      />
      <FallingMoneyBackground />

      <div className="w-full max-w-sm mx-auto lg:ml-[8%] lg:mr-auto space-y-5 relative z-10">
        <div className="flex flex-col items-center text-center">
          <img
            src="/logo.png"
            alt="Hứa Quốc Finance"
            className="w-14 h-14 rounded-2xl object-cover border border-[#F3D57A]/60 shadow-lg mb-3"
          />
          <h1 className="text-xl font-bold text-white tracking-tight drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]">
            Hứa Quốc Finance
          </h1>
          <p className="text-xs text-[#FEF3C7] font-medium mt-1 drop-shadow-[0_1px_6px_rgba(0,0,0,0.9)]">
            Chấm công, quản lý hồ sơ và thanh toán lương
          </p>
        </div>

        <div className="cat-glow-frame shadow-[0_20px_50px_rgba(0,0,0,0.38)]">
          <PerimeterRunningCat />
          <div className="rounded-[16.5px] bg-[#0B0E14]/30 backdrop-blur-md border border-white/20 p-6 relative z-10">
            <h2 className="text-sm font-semibold text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)] mb-5">
              Đăng nhập tài khoản
            </h2>

            {error && (
              <div
                role="alert"
                className="mb-4 rounded-xl bg-rose-950/75 border border-rose-400/50 px-3.5 py-2.5 text-xs text-rose-100"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="login-username"
                  className="block text-xs font-medium text-white/95 drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)] mb-1.5"
                >
                  Tên đăng nhập
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#F3D57A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-username"
                    type="text"
                    autoComplete="username"
                    autoCapitalize="none"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Nhập tên đăng nhập"
                    required
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-black/30 border border-white/25 text-white placeholder:text-white/65 focus:outline-none focus:border-[#F3D57A] focus:bg-black/45 transition"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-xs font-medium text-white/95 drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)] mb-1.5"
                >
                  Mật khẩu
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#F3D57A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-password"
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Nhập mật khẩu"
                    required
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-black/30 border border-white/25 text-white placeholder:text-white/65 focus:outline-none focus:border-[#F3D57A] focus:bg-black/45 transition"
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
    </div>
  );
}
