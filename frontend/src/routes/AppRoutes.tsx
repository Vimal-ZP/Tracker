import { Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from '../layouts/AppLayout';
import { LoginPage } from '../features/auth/LoginPage';
import { DashboardPage } from '../features/dashboard/DashboardPage';
import { AddWorkLogPage } from '../features/work-logs/AddWorkLogPage';
import { TeamWorkLogsPage } from '../features/work-logs/TeamWorkLogsPage';
import { ReportsPage } from '../features/reports/ReportsPage';
import { EmployeesPage } from '../features/employees/EmployeesPage';
import { SettingsPage } from '../features/settings/SettingsPage';
import { RecordPointsPage } from '../features/performance/RecordPointsPage';
import { AppraisalPage } from '../features/performance/AppraisalPage';
import { PointActivityPage } from '../features/performance/PointActivityPage';
import { useAuth } from '../features/auth/AuthContext';
import type { Role } from '../types/api';

function RoleRoute({ roles, children }: { roles: Role[]; children: React.ReactNode }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (!roles.includes(user.role)) return <Navigate to="/" replace />;
  return <>{children}</>;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<AppLayout />}>
        <Route index element={<DashboardPage />} />
        <Route path="work-logs/new" element={<AddWorkLogPage />} />
        <Route path="work-logs" element={<TeamWorkLogsPage />} />
        <Route path="reports" element={<ReportsPage />} />
        <Route
          path="performance"
          element={
            <RoleRoute roles={['SUPER_ADMIN', 'ADMIN']}>
              <RecordPointsPage />
            </RoleRoute>
          }
        />
        <Route
          path="performance/activity"
          element={
            <RoleRoute roles={['SUPER_ADMIN', 'ADMIN']}>
              <PointActivityPage />
            </RoleRoute>
          }
        />
        <Route
          path="performance/:employeeId"
          element={
            <RoleRoute roles={['SUPER_ADMIN', 'ADMIN']}>
              <AppraisalPage />
            </RoleRoute>
          }
        />
        <Route
          path="employees"
          element={
            <RoleRoute roles={['SUPER_ADMIN', 'ADMIN']}>
              <EmployeesPage />
            </RoleRoute>
          }
        />
        <Route
          path="settings"
          element={
            <RoleRoute roles={['SUPER_ADMIN']}>
              <SettingsPage />
            </RoleRoute>
          }
        />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
