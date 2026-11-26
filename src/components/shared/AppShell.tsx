import * as React from 'react';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  Calendar,
  CheckSquare,
  ChevronRight,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareWarning,
  PanelLeftClose,
  PanelLeftOpen,
  Receipt,
  Search,
  Settings,
  Shield,
  UserCheck,
  UserCircle2,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { signOut } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { useErpStore } from '@/store/useErpStore';
import {
  canAccessModule,
  isAdminRole,
  PRIMARY_ROLES,
  ROLE_DEFINITIONS,
  type ErpModule,
} from '@/lib/permissions';
import { isSuperAdminRecord } from '@/services/firestoreErp';
import type { UserRole } from '@/types/erp';
import { cn } from '@/lib/utils';
import { getFormattedToday } from '@/lib/dateUtils';
import { AcademyLogoMark } from '@/components/shared/AcademyLogoMark';
import { StudentFormModal } from '@/components/students/StudentFormModal';
import { PWAInstallButton } from '@/components/shared/PWAInstallButton';
import { OnlineStatusBanner } from '@/components/shared/OnlineStatusBanner';
import { toast } from 'sonner';

interface NavItem {
  label: string;
  to: string;
  module: ErpModule;
  icon: typeof LayoutDashboard;
  section: 'main' | 'operations';
}

const ADMIN_NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', to: '/dashboard', module: 'dashboard', icon: LayoutDashboard, section: 'main' },
  { label: 'Students', to: '/students', module: 'students', icon: Users, section: 'main' },
  { label: 'Attendance', to: '/attendance', module: 'attendance', icon: CheckSquare, section: 'main' },
  { label: 'Teachers', to: '/teachers', module: 'teachers', icon: UserCheck, section: 'main' },
  { label: 'Fee Management', to: '/finance', module: 'finance', icon: Wallet, section: 'operations' },
  { label: 'Complaints', to: '/complaints', module: 'complaints', icon: MessageSquareWarning, section: 'operations' },
  { label: 'Reports', to: '/reports', module: 'reports', icon: BarChart3, section: 'operations' },
  { label: 'Settings', to: '/settings', module: 'settings', icon: Settings, section: 'operations' },
];

const TEACHER_NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', to: '/teacher-portal', module: 'teacher_portal', icon: LayoutDashboard, section: 'main' },
  { label: 'Students', to: '/students', module: 'students', icon: Users, section: 'main' },
  { label: 'Add Student', to: '/students?action=add', module: 'add_student', icon: UserPlus, section: 'main' },
  { label: 'Attendance', to: '/attendance', module: 'attendance', icon: CheckSquare, section: 'main' },
  { label: 'Fee Status', to: '/finance', module: 'finance', icon: Wallet, section: 'operations' },
  { label: 'Receive Fee', to: '/cash-desk', module: 'cash_desk', icon: Receipt, section: 'operations' },
  { label: 'Complaints', to: '/complaints', module: 'complaints', icon: MessageSquareWarning, section: 'operations' },
  { label: 'My Profile', to: '/my-profile', module: 'teacher_profile', icon: UserCircle2, section: 'operations' },
];

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? parts[0]?.[1] ?? '')).toUpperCase();
}

export function AppShell() {
  const navigate = useNavigate();
  const location = useLocation();
  const searchInputRef = React.useRef<HTMLInputElement>(null);
  const searchBoxRef = React.useRef<HTMLDivElement>(null);
  const notifBoxRef = React.useRef<HTMLDivElement>(null);

  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [notifOpen, setNotifOpen] = React.useState(false);

  const session = useErpStore((s) => s.session);
  const userRecord = useErpStore((s) => s.userRecord);
  const campuses = useErpStore((s) => s.campuses);
  const selectedCampusId = useErpStore((s) => s.selectedCampusId);
  const students = useErpStore((s) => s.students);
  const staff = useErpStore((s) => s.staff);
  const notices = useErpStore((s) => s.notices);
  const disciplineRecords = useErpStore((s) => s.disciplineRecords);
  const settings = useErpStore((s) => s.settings);

  const switchRole = useErpStore((s) => s.switchRole);
  const setSelectedCampusId = useErpStore((s) => s.setSelectedCampusId);
  const openAddStudentModal = useErpStore((s) => s.openAddStudentModal);

  const adminMode = isAdminRole(session.role);
  const canSwitchWorkspace = isSuperAdminRecord(userRecord);
  const teacherRecord = staff.find((s) => s.id === session.linkedTeacherId);

  const visibleNav = React.useMemo(() => {
    const source = adminMode ? ADMIN_NAV_ITEMS : TEACHER_NAV_ITEMS;
    return source.filter((item) =>
      canAccessModule(session.role, item.module, settings.teacherPermissions)
    );
  }, [adminMode, session.role, settings.teacherPermissions]);

  const mainNavItems = visibleNav.filter((n) => n.section === 'main');
  const operationsNavItems = visibleNav.filter((n) => n.section === 'operations');

  const scopedStudents = React.useMemo(() => {
    if (adminMode) return students;
    const assigned = new Set(teacherRecord?.assignedClassIds ?? []);
    return students.filter((st) => assigned.has(st.classId));
  }, [adminMode, students, teacherRecord]);

  const searchResults = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { pages: [], students: [], staff: [] };
    return {
      pages: visibleNav.filter((n) => n.label.toLowerCase().includes(q)).slice(0, 4),
      students: scopedStudents
        .filter(
          (st) =>
            `${st.firstName} ${st.lastName}`.toLowerCase().includes(q) ||
            st.admissionNo.toLowerCase().includes(q) ||
            String(st.rollNo) === q
        )
        .slice(0, 5),
      staff: adminMode
        ? staff
            .filter(
              (t) =>
                t.roleType === 'teacher' &&
                `${t.firstName} ${t.lastName}`.toLowerCase().includes(q)
            )
            .slice(0, 3)
        : [],
    };
  }, [searchQuery, visibleNav, scopedStudents, staff, adminMode]);

  const pendingComplaintsCount = React.useMemo(() => {
    const scopedIds = new Set(scopedStudents.map((s) => s.id));
    return disciplineRecords.filter(
      (d) => scopedIds.has(d.studentId) && (d.status === 'pending' || d.status === 'open')
    ).length;
  }, [disciplineRecords, scopedStudents]);

  // Keyboard shortcut Cmd/Ctrl+K, Escape & outside-click to dismiss popovers cleanly
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        setSearchOpen(true);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
        setNotifOpen(false);
        setMobileOpen(false);
      }
    };
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (searchBoxRef.current && !searchBoxRef.current.contains(target)) {
        setSearchOpen(false);
      }
      if (notifBoxRef.current && !notifBoxRef.current.contains(target)) {
        setNotifOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, []);

  const handleRoleSwitch = (nextRole: UserRole) => {
    if (!canSwitchWorkspace) return;
    switchRole(nextRole);
    const targetRoute = ROLE_DEFINITIONS[nextRole].defaultRoute;
    navigate(targetRoute);
    toast.success(`Switched workspace to ${ROLE_DEFINITIONS[nextRole].label}`);
  };

  const handleSignOut = async () => {
    await signOut(auth).catch(() => undefined);
    navigate('/login');
  };

  React.useEffect(() => {
    setMobileOpen(false);
    setSearchOpen(false);
    setNotifOpen(false);
  }, [location.pathname, location.search]);

  const academyName = settings.academyName?.trim() || 'Growmore Academy';
  const normalizedRole: UserRole = adminMode ? 'super_admin' : 'teacher';

  const activeCampusLabel =
    selectedCampusId === 'all'
      ? 'All Campuses'
      : campuses.find((c) => c.id === selectedCampusId)?.name ?? 'Main Campus';

  const currentBreadcrumb = React.useMemo(() => {
    if (location.pathname.startsWith('/students/')) return 'Student Profile';
    if (location.pathname.startsWith('/teachers/')) return 'Teacher Profile';
    if (location.pathname === '/cash-desk') return 'Receive Fee';
    const match = visibleNav.find(
      (n) => n.to === location.pathname || (n.to !== '/dashboard' && location.pathname.startsWith(n.to))
    );
    return match?.label ?? 'Dashboard';
  }, [location.pathname, visibleNav]);

  const activePillClass =
    settings.themeAccent === 'cyan'
      ? 'bg-[#06B6D4] text-white shadow-[0_6px_18px_rgba(6,182,212,0.35)]'
      : settings.themeAccent === 'emerald'
      ? 'bg-[#10B981] text-white shadow-[0_6px_18px_rgba(16,185,129,0.35)]'
      : settings.themeAccent === 'purple'
      ? 'bg-[#7C3AED] text-white shadow-[0_6px_18px_rgba(124,58,237,0.35)]'
      : 'bg-gradient-to-r from-[#4F46E5] to-[#6366F1] text-white shadow-[0_6px_18px_rgba(79,70,229,0.38)]';

  const renderNavLink = (item: NavItem, isDrawer = false) => {
    const Icon = item.icon;
    const compactIconsOnly = collapsed && !isDrawer;
    const isAddStudent = item.to.includes('action=add');
    if (isAddStudent) {
      return (
        <button
          key={item.to}
          type="button"
          title={compactIconsOnly ? item.label : undefined}
          onClick={() => {
            setMobileOpen(false);
            openAddStudentModal();
          }}
          className="group flex w-full items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-medium text-[#D6D4F5]/85 transition-all duration-150 hover:bg-white/10 hover:text-white whitespace-nowrap cursor-pointer"
        >
          <Icon className="h-4 w-4 shrink-0 transition-transform duration-150 group-hover:scale-105" aria-hidden="true" />
          {!compactIconsOnly && <span className="truncate">{item.label}</span>}
        </button>
      );
    }

    const activeCheck =
      item.to === '/students'
        ? location.pathname.startsWith('/students')
        : location.pathname === item.to ||
          (item.to !== '/dashboard' &&
            item.to !== '/teacher-portal' &&
            location.pathname.startsWith(item.to));

    return (
      <NavLink
        key={item.to}
        to={item.to}
        title={compactIconsOnly ? item.label : undefined}
        className={() =>
          cn(
            'group flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-medium transition-all duration-150 whitespace-nowrap',
            activeCheck
              ? activePillClass
              : 'text-[#D6D4F5]/85 hover:bg-white/10 hover:text-white'
          )
        }
      >
        <Icon
          className={cn(
            'h-4 w-4 shrink-0 transition-transform duration-150',
            !activeCheck && 'group-hover:scale-105'
          )}
          aria-hidden="true"
        />
        {!compactIconsOnly && <span className="truncate">{item.label}</span>}
        {!compactIconsOnly && item.module === 'complaints' && pendingComplaintsCount > 0 && (
          <span className="ml-auto inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#F59E0B] px-1.5 text-[10px] font-bold text-[#25205B] tabular-nums">
            {pendingComplaintsCount}
          </span>
        )}
      </NavLink>
    );
  };

  const renderSidebarContent = (isDrawer = false) => {
    const compactIconsOnly = collapsed && !isDrawer;
    return (
      <div className="flex h-full w-full flex-col overflow-hidden bg-gradient-to-b from-[#1E1B4B] via-[#191642] to-[#131036] text-white">
        {/* Anchored Brand Header */}
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-white/10 px-3.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <AcademyLogoMark
              logoUrl={settings.logoUrl}
              academyName={academyName}
              className="h-9 w-9 rounded-xl p-0.5 shadow-sm ring-1 ring-white/20"
              imgClassName="rounded-lg"
              fallbackClassName="rounded-lg"
            />
            {!compactIconsOnly && (
              <div className="min-w-0">
                <div className="truncate font-display text-sm font-bold tracking-tight text-white">
                  {academyName}
                </div>
                <div className="truncate text-[11px] text-[#C7D2FE]">
                  {adminMode ? activeCampusLabel : 'Teacher Portal'}
                </div>
              </div>
            )}
          </div>
          {!isDrawer && (
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              className="hidden lg:inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-[#C4C2F0] hover:bg-white/15 hover:text-white transition-colors cursor-pointer shrink-0"
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
            </button>
          )}
          {isDrawer && (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="lg:hidden inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#C4C2F0] hover:bg-white/10 hover:text-white cursor-pointer"
              aria-label="Close navigation menu"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Independently Scrollable Navigation Area */}
        <nav
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-2.5 py-3 space-y-4"
          aria-label="Primary Sidebar"
        >
          <div className="space-y-1">
            {!compactIconsOnly && (
              <div className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-widest text-[#A5A3D8]/75">
                {adminMode ? 'Academic Management' : 'Class Workspace'}
              </div>
            )}
            {mainNavItems.map((item) => renderNavLink(item, isDrawer))}
          </div>

          {operationsNavItems.length > 0 && (
            <div className="space-y-1">
              {!compactIconsOnly && (
                <div className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-widest text-[#A5A3D8]/75">
                  {adminMode ? 'Finance & Administration' : 'Fees & Profile'}
                </div>
              )}
              {operationsNavItems.map((item) => renderNavLink(item, isDrawer))}
            </div>
          )}

          {/* Mobile Drawer Quick Context Controls */}
          {isDrawer && (adminMode || canSwitchWorkspace) && (
            <div className="space-y-2 border-t border-white/10 pt-3 px-1">
              {adminMode && (
                <div className="space-y-1">
                  <label htmlFor="mobile-campus-filter" className="block text-[10px] font-semibold uppercase tracking-wider text-[#A5A3D8]">
                    Active Campus
                  </label>
                  <select
                    id="mobile-campus-filter"
                    value={selectedCampusId}
                    onChange={(e) => setSelectedCampusId(e.target.value)}
                    className="h-9 w-full rounded-xl border border-white/15 bg-white/10 px-2.5 text-xs font-medium text-white focus:outline-none focus:ring-2 focus:ring-[#6366F1]"
                  >
                    <option value="all" className="text-[#0F172A]">All Campuses ({students.length})</option>
                    {campuses.map((c) => (
                      <option key={c.id} value={c.id} className="text-[#0F172A]">
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {canSwitchWorkspace && (
                <div className="space-y-1">
                  <label htmlFor="mobile-role-switcher" className="block text-[10px] font-semibold uppercase tracking-wider text-[#A5A3D8]">
                    Portal Workspace
                  </label>
                  <select
                    id="mobile-role-switcher"
                    value={normalizedRole}
                    onChange={(e) => {
                      handleRoleSwitch(e.target.value as UserRole);
                      setMobileOpen(false);
                    }}
                    className="h-9 w-full rounded-xl border border-white/20 bg-white/10 px-2.5 text-xs font-semibold text-white focus:outline-none focus:ring-2 focus:ring-[#6366F1]"
                  >
                    {PRIMARY_ROLES.map((r) => (
                      <option key={r} value={r} className="text-[#0F172A]">
                        {ROLE_DEFINITIONS[r].label}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}
        </nav>

        {/* Anchored Bottom User Profile & Sign Out */}
        <div className="shrink-0 border-t border-white/10 bg-[#1B1746]/85 p-2.5 space-y-2">
          {!compactIconsOnly ? (
            <>
              <div className="flex items-center gap-2.5 px-1">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#5B55F4] text-xs font-bold text-white ring-2 ring-white/15 overflow-hidden">
                  {session.avatarUrl ? (
                    <img
                      src={session.avatarUrl}
                      alt={session.name}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    getInitials(session.name)
                  )}
                </div>
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-white">{session.name}</div>
                  <div className="truncate text-[11px] text-[#B8B5E8]">
                    {adminMode ? 'Super Admin' : teacherRecord?.designation ?? 'Teacher'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-white/15 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            </>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#5B55F4] text-xs font-bold text-white ring-2 ring-white/15 overflow-hidden">
                {session.avatarUrl ? (
                  <img
                    src={session.avatarUrl}
                    alt={session.name}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  getInitials(session.name)
                )}
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                title="Sign Out"
                aria-label="Sign Out"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white hover:bg-white/15 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-[#F4F7FB] text-[#0F172A]">
      {/* Fixed Desktop Sidebar — Never scrolls out of view */}
      <aside
        className={cn(
          'hidden lg:flex lg:fixed lg:inset-y-0 lg:left-0 lg:z-40 flex-col transition-[width] duration-200 ease-out no-print',
          collapsed ? 'lg:w-[76px]' : 'lg:w-[244px]'
        )}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden no-print">
          <div
            className="fixed inset-0 bg-[#1E1B4B]/60 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 h-[100dvh] w-[260px] max-w-[82vw] shrink-0 shadow-2xl">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Content Area Offset by Fixed Sidebar on Desktop */}
      <div
        className={cn(
          'flex min-w-0 min-h-[100dvh] flex-1 flex-col pb-16 lg:pb-0 transition-[padding] duration-200 ease-out',
          collapsed ? 'lg:pl-[76px]' : 'lg:pl-[244px]'
        )}
      >
        {/* Slim Sticky Top Navigation Bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 sm:gap-3 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-xs px-3 sm:px-4 lg:px-6 no-print">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
            {/* Mobile drawer button */}
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden inline-flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-xl border border-[#E2E8F0] text-[#0F172A] hover:bg-[#F4F7FB] cursor-pointer shrink-0"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>

            {/* Desktop quick sidebar toggle */}
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              className="hidden lg:inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#64748B] hover:bg-[#F4F7FB] hover:text-[#1E1B4B] transition-colors cursor-pointer shrink-0"
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
            </button>

            {/* Compact Breadcrumb */}
            <div className="hidden xl:flex items-center gap-1.5 text-xs text-[#64748B] whitespace-nowrap shrink-0">
              <span className="font-semibold text-[#1E1B4B]">{academyName}</span>
              <ChevronRight className="h-3.5 w-3.5 text-[#94A3B8]" />
              <span className="font-medium text-[#64748B]">{currentBreadcrumb}</span>
            </div>

            {/* Global Search */}
            <div ref={searchBoxRef} className="relative w-full max-w-xs sm:max-w-sm">
              <Search className="pointer-events-none absolute left-2.5 sm:left-3 top-1/2 h-3.5 w-3.5 sm:h-4 sm:w-4 -translate-y-1/2 text-[#64748B]" />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchOpen(true);
                }}
                placeholder="Search students, roll #..."
                className="h-8 sm:h-9 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pl-8 sm:pl-9 pr-3 sm:pr-12 text-xs sm:text-sm text-[#0F172A] placeholder:text-[#64748B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F46E5] transition-colors"
              />
              <kbd className="pointer-events-none hidden sm:inline-flex absolute right-2.5 top-1/2 -translate-y-1/2 items-center rounded-md border border-[#E2E8F0] bg-white px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#64748B]">
                ⌘K
              </kbd>
              {searchOpen && searchQuery.trim().length > 0 && (
                <div className="absolute left-0 top-10 sm:top-11 z-40 w-[calc(100vw-2rem)] max-w-sm sm:w-full sm:min-w-[290px] rounded-2xl border border-[#E2E8F0] bg-white p-2 shadow-xl">
                  {searchResults.pages.length === 0 &&
                  searchResults.students.length === 0 &&
                  searchResults.staff.length === 0 ? (
                    <div className="px-3 py-4 text-center text-xs text-[#64748B]">
                      No matches found for &ldquo;{searchQuery}&rdquo;
                    </div>
                  ) : (
                    <div className="space-y-2 text-xs">
                      {searchResults.pages.length > 0 && (
                        <div>
                          <div className="px-2 py-1 font-semibold text-[#64748B]">Pages</div>
                          {searchResults.pages.map((p) => (
                            <button
                              key={p.to}
                              type="button"
                              onClick={() => {
                                navigate(p.to);
                                setSearchQuery('');
                                setSearchOpen(false);
                              }}
                              className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[#17233B] hover:bg-[#F3F6FC] cursor-pointer"
                            >
                              <p.icon className="h-3.5 w-3.5 text-[#5B55F4]" />
                              <span>{p.label}</span>
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults.students.length > 0 && (
                        <div>
                          <div className="px-2 py-1 font-semibold text-[#64748B]">Students</div>
                          {searchResults.students.map((st) => (
                            <button
                              key={st.id}
                              type="button"
                              onClick={() => {
                                navigate(`/students/${st.id}`);
                                setSearchQuery('');
                                setSearchOpen(false);
                              }}
                              className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left hover:bg-[#F3F6FC] cursor-pointer"
                            >
                              <span className="font-medium text-[#17233B] truncate pr-2">
                                {st.firstName} {st.lastName}
                              </span>
                              <span className="font-mono text-[11px] text-[#64748B] shrink-0">
                                Roll #{st.rollNo}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults.staff.length > 0 && (
                        <div>
                          <div className="px-2 py-1 font-semibold text-[#64748B]">Teachers</div>
                          {searchResults.staff.map((t) => (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => {
                                navigate(`/teachers/${t.id}`);
                                setSearchQuery('');
                                setSearchOpen(false);
                              }}
                              className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left hover:bg-[#F3F6FC] cursor-pointer"
                            >
                              <span className="font-medium text-[#17233B] truncate pr-2">
                                {t.firstName} {t.lastName}
                              </span>
                              <span className="text-[11px] text-[#64748B] shrink-0">{t.employeeNo}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Dynamic Date Display */}
            <div className="hidden lg:inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs font-medium text-[#17233B] whitespace-nowrap">
              <Calendar className="h-3.5 w-3.5 text-[#5B55F4]" aria-hidden="true" />
              <span>{getFormattedToday()}</span>
            </div>

            {adminMode && (
              <select
                aria-label="Active Campus Filter"
                value={selectedCampusId}
                onChange={(e) => setSelectedCampusId(e.target.value)}
                className="hidden md:block h-9 max-w-[175px] rounded-xl border border-[#E2E8F0] bg-white px-2.5 text-xs font-medium text-[#17233B] focus:outline-none focus:ring-2 focus:ring-[#5B55F4] cursor-pointer"
              >
                <option value="all">All Campuses ({students.length})</option>
                {campuses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}

            {/* 2-Portal Switcher (Strictly Super Admin preview only) */}
            {canSwitchWorkspace && (
              <div className="hidden sm:flex relative items-center">
                <Shield className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#5B55F4]" aria-hidden="true" />
                <select
                  id="role-switcher"
                  aria-label="Portal Switcher"
                  value={normalizedRole}
                  onChange={(e) => handleRoleSwitch(e.target.value as UserRole)}
                  className="h-9 rounded-xl border border-[#5B55F4]/30 bg-[#F3F2FF] pl-7 pr-3 text-xs font-semibold text-[#25205B] focus:outline-none focus:ring-2 focus:ring-[#5B55F4] cursor-pointer"
                >
                  {PRIMARY_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_DEFINITIONS[r].label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <PWAInstallButton variant="header" />

            {/* Notifications */}
            <div ref={notifBoxRef} className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                className="relative inline-flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F4F7FB] transition-colors cursor-pointer"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {notices.length + pendingComplaintsCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#4F46E5] px-1 text-[10px] font-bold text-white tabular-nums">
                    {notices.length + pendingComplaintsCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 top-10 sm:top-11 z-40 w-[calc(100vw-1.5rem)] max-w-xs sm:w-80 rounded-2xl border border-[#E2E8F0] bg-white p-3 shadow-xl">
                  <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2">
                    <span className="font-display text-xs font-semibold text-[#25205B]">
                      Academy Alerts &amp; Notices
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        navigate('/complaints');
                      }}
                      className="text-xs font-medium text-[#5B55F4] hover:underline cursor-pointer"
                    >
                      Complaints ({pendingComplaintsCount})
                    </button>
                  </div>
                  <div className="mt-2 max-h-64 space-y-2 overflow-y-auto">
                    {notices.length === 0 ? (
                      <div className="px-2 py-4 text-center text-xs text-[#64748B]">
                        No academy notices posted yet.
                      </div>
                    ) : (
                      notices.slice(0, 4).map((n) => (
                        <div key={n.id} className="rounded-xl bg-[#F8FAFC] p-2.5 text-xs">
                          <div className="font-semibold text-[#17233B]">{n.title}</div>
                          <div className="mt-0.5 line-clamp-2 text-[#64748B]">{n.body}</div>
                          <div className="mt-1 text-[11px] text-[#94A3B8]">
                            {n.createdAt} · {n.category}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profile & Role Pill */}
            <button
              type="button"
              onClick={handleSignOut}
              title="Sign Out"
              className="inline-flex h-8 sm:h-9 items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-1.5 sm:px-2.5 text-left hover:bg-[#F3F6FC] transition-colors cursor-pointer"
            >
              <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#5B55F4] text-[10px] font-bold text-white overflow-hidden">
                {session.avatarUrl ? (
                  <img
                    src={session.avatarUrl}
                    alt={session.name}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  getInitials(session.name)
                )}
              </div>
              <div className="hidden md:block leading-tight">
                <div className="max-w-[120px] truncate text-xs font-semibold text-[#17233B]">
                  {session.name}
                </div>
                <div className="text-[10px] text-[#64748B]">
                  {adminMode ? 'Super Admin' : 'Teacher'}
                </div>
              </div>
            </button>
          </div>
        </header>

        {/* Page Viewport */}
        <main className="flex-1 px-3 py-3.5 sm:px-4 sm:py-5 lg:px-6 lg:py-6">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16 }}
            className="mx-auto max-w-[1440px]"
          >
            <Outlet />
          </motion.div>
        </main>
      </div>

      {/* Slim Mobile App Bottom Navigation Bar */}
      <nav
        aria-label="Mobile Quick Navigation"
        className="fixed bottom-0 left-0 right-0 z-30 grid h-14 grid-cols-5 items-center border-t border-[#E2E8F0] bg-white/95 backdrop-blur-xs px-1 lg:hidden no-print"
      >
        {[
          { label: 'Home', to: adminMode ? '/dashboard' : '/teacher-portal', icon: LayoutDashboard },
          { label: 'Students', to: '/students', icon: Users },
          { label: 'Attendance', to: '/attendance', icon: CheckSquare },
          { label: 'Fees', to: adminMode ? '/finance' : '/cash-desk', icon: Wallet },
        ].map((item) => {
          const Icon = item.icon;
          const isAct = location.pathname.startsWith(item.to);
          return (
            <button
              key={item.to}
              type="button"
              onClick={() => navigate(item.to)}
              className={cn(
                'flex flex-col items-center justify-center gap-0.5 rounded-lg py-1 text-[10px] font-medium cursor-pointer transition-colors',
                isAct ? 'text-[#4F46E5] font-semibold' : 'text-[#64748B]'
              )}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className={cn(
            'flex flex-col items-center justify-center gap-0.5 rounded-lg py-1 text-[10px] font-medium cursor-pointer transition-colors',
            mobileOpen ? 'text-[#4F46E5] font-semibold' : 'text-[#64748B]'
          )}
        >
          <Menu className="h-4 w-4" />
          <span>Menu</span>
        </button>
      </nav>

      {/* Global Centered Add/Edit Student Modal & Connectivity Banner */}
      <StudentFormModal />
      <OnlineStatusBanner />
    </div>
  );
}
