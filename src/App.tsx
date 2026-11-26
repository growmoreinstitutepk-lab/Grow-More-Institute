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
import { AcademyDashboard } from '@/pages/dashboard/AcademyDashboard';
import { TeacherPortalPage } from '@/pages/portals/TeacherPortalPage';
import { StudentsDirectoryPage } from '@/pages/students/StudentsDirectoryPage';
import { StudentProfilePage } from '@/pages/students/StudentProfilePage';
import { AttendancePage } from '@/pages/attendance/AttendancePage';
import { FinanceDashboardPage } from '@/pages/finance/FinanceDashboardPage';
import { CashDeskPage } from '@/pages/finance/CashDeskPage';
import { TeachersPage } from '@/pages/teachers/TeachersPage';
import { TeacherProfilePage } from '@/pages/teachers/TeacherProfilePage';
import { DisciplinePage } from '@/pages/discipline/DisciplinePage';
import { ReportsCenterPage } from '@/pages/reports/ReportsCenterPage';
import { SettingsPage } from '@/pages/settings/SettingsPage';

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
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F4F7FB] p-6 text-center">
        <div className="flex flex-col items-center gap-3.5 rounded-2xl border border-[#E2E8F0] bg-white px-8 py-7 shadow-[0_8px_30px_rgba(30,27,75,0.06)]">
          <AcademyLogoMark
            logoUrl={settings.logoUrl}
            academyName={academyName}
            className="h-12 w-12 rounded-xl border border-[#E2E8F0] p-0.5 shadow-xs"
            imgClassName="rounded-lg"
            fallbackClassName="rounded-lg"
          />
          <div className="flex items-center gap-2 font-display text-base font-bold text-[#1E1B4B]">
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

                  {/* Teachers & Profile */}
                  <Route
                    path="/teachers"
                    element={
                      <PermissionGate module="teachers">
                        <TeachersPage />
                      </PermissionGate>
                    }
                  />
                  <Route
                    path="/teachers/:id"
                    element={
                      <PermissionGate module="teachers">
                        <TeacherProfilePage />
                      </PermissionGate>
                    }
                  />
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
            <Toaster richColors position="top-right" />
          </BrowserRouter>
        </FirebaseProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
