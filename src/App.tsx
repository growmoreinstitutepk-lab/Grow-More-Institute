/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { Toaster } from 'sonner';

import { AppShell } from '@/components/shared/AppShell';
import { AcademyLogoMark } from '@/components/shared/AcademyLogoMark';
import { ErrorBoundary } from '@/components/shared/ErrorBoundary';
import { FirebaseProvider } from '@/components/shared/FirebaseProvider';
import { PermissionGate } from '@/components/shared/PermissionGate';
import { ROLE_DEFINITIONS } from '@/lib/permissions';
import { useErpStore } from '@/store/useErpStore';

import { LoginPage } from '@/pages/LoginPage';
import { NotFoundPage } from '@/pages/NotFoundPage';

const AcademyDashboard = React.lazy(() =>
  import('@/pages/dashboard/AcademyDashboard').then((m) => ({ default: m.AcademyDashboard }))
);
const TeacherPortalPage = React.lazy(() =>
  import('@/pages/portals/TeacherPortalPage').then((m) => ({ default: m.TeacherPortalPage }))
);
const StudentsDirectoryPage = React.lazy(() =>
  import('@/pages/students/StudentsDirectoryPage').then((m) => ({
    default: m.StudentsDirectoryPage,
  }))
);
const StudentProfilePage = React.lazy(() =>
  import('@/pages/students/StudentProfilePage').then((m) => ({ default: m.StudentProfilePage }))
);
const AttendancePage = React.lazy(() =>
  import('@/pages/attendance/AttendancePage').then((m) => ({ default: m.AttendancePage }))
);
const FinanceDashboardPage = React.lazy(() =>
  import('@/pages/finance/FinanceDashboardPage').then((m) => ({ default: m.FinanceDashboardPage }))
);
const CashDeskPage = React.lazy(() =>
  import('@/pages/finance/CashDeskPage').then((m) => ({ default: m.CashDeskPage }))
);
const TeacherProfilePage = React.lazy(() =>
  import('@/pages/teachers/TeacherProfilePage').then((m) => ({ default: m.TeacherProfilePage }))
);
const DisciplinePage = React.lazy(() =>
  import('@/pages/discipline/DisciplinePage').then((m) => ({ default: m.DisciplinePage }))
);
const ReportsCenterPage = React.lazy(() =>
  import('@/pages/reports/ReportsCenterPage').then((m) => ({ default: m.ReportsCenterPage }))
);
const SettingsPage = React.lazy(() =>
  import('@/pages/settings/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);

function RouteLoadingFallback() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center p-6">
      <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-medium text-slate-600 shadow-xs">
        <Loader2 className="h-3.5 w-3.5 animate-spin text-[#4F46E5]" />
        <span>Loading view...</span>
      </div>
    </div>
  );
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      refetchOnWindowFocus: false,
    },
  },
});

function DefaultRedirect() {
  const isAuthenticated = useErpStore((s) => s.isAuthenticated);
  const role = useErpStore((s) => s.session.role);
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  const target = ROLE_DEFINITIONS[role]?.defaultRoute ?? '/dashboard';
  return <Navigate to={target} replace />;
}

function AuthGuard() {
  const authReady = useErpStore((s) => s.authReady);
  const isAuthenticated = useErpStore((s) => s.isAuthenticated);
  const dataLoaded = useErpStore((s) => s.dataLoaded);
  const settings = useErpStore((s) => s.settings);
  const academyName = settings.academyName?.trim() || 'Growmore Academy';

  if (!authReady || (isAuthenticated && !dataLoaded)) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-[#F8FAFC] p-4 text-center">
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-[#E2E8F0] bg-white px-6 py-5 shadow-sm">
          <AcademyLogoMark
            logoUrl={settings.logoUrl}
            academyName={academyName}
            className="h-11 w-11 rounded-xl border border-[#E2E8F0] p-0.5 shadow-xs"
            imgClassName="rounded-lg"
            fallbackClassName="rounded-lg"
          />
          <div className="flex items-center gap-2 font-display text-sm sm:text-base font-bold text-[#1E1B4B]">
            <Loader2 className="h-4 w-4 animate-spin text-[#4F46E5]" />
            <span>{academyName}</span>
          </div>
          <p className="text-xs text-[#64748B]">
            {!authReady ? 'Checking session...' : 'Syncing academy records from Firebase...'}
          </p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}

function DocumentTitleSync() {
  const academyName = useErpStore((s) => s.settings.academyName);
  React.useEffect(() => {
    const cleanName = academyName?.trim() || 'Growmore Academy';
    document.title = `${cleanName} · Management System`;
  }, [academyName]);
  return null;
}

export default function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <FirebaseProvider>
          <DocumentTitleSync />
          <BrowserRouter>
            <React.Suspense fallback={<RouteLoadingFallback />}>
              <Routes>
                <Route path="/login" element={<LoginPage />} />

                <Route element={<AuthGuard />}>
                  <Route element={<AppShell />}>
                    <Route path="/" element={<DefaultRedirect />} />

                    {/* Portals & Dashboards */}
                    <Route
                    path="/dashboard"
                    element={
                      <PermissionGate module="dashboard">
                        <AcademyDashboard />
                      </PermissionGate>
                    }
                  />
                  <Route
                    path="/teacher-portal"
                    element={
                      <PermissionGate module="teacher_portal">
                        <TeacherPortalPage />
                      </PermissionGate>
                    }
                  />

                  {/* Student Management */}
                  <Route
                    path="/students"
                    element={
                      <PermissionGate module="students">
                        <StudentsDirectoryPage />
                      </PermissionGate>
                    }
                  />
                  <Route
                    path="/students/:id"
                    element={
                      <PermissionGate module="students">
                        <StudentProfilePage />
                      </PermissionGate>
                    }
                  />

                  {/* Attendance */}
                  <Route
                    path="/attendance"
                    element={
                      <PermissionGate module="attendance">
                        <AttendancePage />
                      </PermissionGate>
                    }
                  />

                  {/* Fee Management & Cash Desk */}
                  <Route
                    path="/finance"
                    element={
                      <PermissionGate module="finance">
                        <FinanceDashboardPage />
                      </PermissionGate>
                    }
                  />
                  <Route
                    path="/cash-desk"
                    element={
                      <PermissionGate module="cash_desk">
                        <CashDeskPage />
                      </PermissionGate>
                    }
                  />

                  {/* Complaints Management */}
                  <Route
                    path="/complaints"
                    element={
                      <PermissionGate module="complaints">
                        <DisciplinePage />
                      </PermissionGate>
                    }
                  />
                  <Route
                    path="/discipline"
                    element={
                      <PermissionGate module="complaints">
                        <DisciplinePage />
                      </PermissionGate>
                    }
                  />

                  {/* Teacher Profile & Legacy Teacher Module Redirect */}
                  <Route path="/teachers" element={<DefaultRedirect />} />
                  <Route path="/teachers/:id" element={<DefaultRedirect />} />
                  <Route
                    path="/my-profile"
                    element={
                      <PermissionGate module="teacher_profile">
                        <TeacherProfilePage />
                      </PermissionGate>
                    }
                  />

                  {/* Reports & Settings */}
                  <Route
                    path="/reports"
                    element={
                      <PermissionGate module="reports">
                        <ReportsCenterPage />
                      </PermissionGate>
                    }
                  />
                  <Route
                    path="/settings"
                    element={
                      <PermissionGate module="settings">
                        <SettingsPage />
                      </PermissionGate>
                    }
                  />

                  {/* Removed legacy modules redirected cleanly */}
                  <Route path="/super-admin/*" element={<DefaultRedirect />} />
                  <Route path="/super-admin" element={<DefaultRedirect />} />
                  <Route path="/student-portal" element={<DefaultRedirect />} />
                  <Route path="/parent-portal" element={<DefaultRedirect />} />
                  <Route path="/admissions" element={<DefaultRedirect />} />
                  <Route path="/academics" element={<DefaultRedirect />} />
                  <Route path="/exams" element={<DefaultRedirect />} />
                  <Route path="/homework" element={<DefaultRedirect />} />
                  <Route path="/expenses" element={<DefaultRedirect />} />
                  <Route path="/communication" element={<DefaultRedirect />} />
                  <Route path="/events" element={<DefaultRedirect />} />
                </Route>
              </Route>

              <Route path="*" element={<NotFoundPage />} />
            </Routes>
            </React.Suspense>
            <Toaster richColors position="top-right" />
          </BrowserRouter>
        </FirebaseProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
