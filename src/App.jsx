import { useAuth } from './context/AuthContext';
import LoginPage from './pages/LoginPage';
import EmployeeDashboard from './pages/EmployeeDashboard';
import ManagerDashboard from './pages/ManagerDashboard';

export default function App() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-500 text-sm">
        Đang tải dữ liệu...
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  if (user.role === 'MANAGER') {
    return <ManagerDashboard />;
  }

  return <EmployeeDashboard />;
}
