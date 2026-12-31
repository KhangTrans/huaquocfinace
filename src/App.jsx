import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import LoginPage from './pages/LoginPage';
import EmployeeDashboard from './pages/EmployeeDashboard';
import ManagerDashboard from './pages/ManagerDashboard';
import EmployeeDetailPage from './pages/EmployeeDetailPage';
import LuxuryLoader from './components/LuxuryLoader';

export default function App() {
  const { user, loading } = useAuth();

  if (loading) {
    return <LuxuryLoader fullScreen subtext="Vui lòng chờ trong giây lát" />;
  }

  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  if (user.role === 'MANAGER') {
    return (
      <Routes>
        <Route path="/manager/employees/:employeeId" element={<EmployeeDetailPage />} />
        <Route path="/manager/:tab" element={<ManagerDashboard />} />
        <Route path="*" element={<Navigate to="/manager/employees" replace />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route path="/employee/:tab" element={<EmployeeDashboard />} />
      <Route path="*" element={<Navigate to="/employee/attendance" replace />} />
    </Routes>
  );
}
