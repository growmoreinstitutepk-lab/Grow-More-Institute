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
  UserCircle2,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { signOut } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { useErpStore } from '@/store/useErpStore';
import {
  canAccessModule,
  getEffectiveAssignedClassIds,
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
  const [mobileSearchOpen, setMobileSearchOpen] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [notifOpen, setNotifOpen] = React.useState(false);
  const mobileSearchInputRef = React.useRef<HTMLInputElement>(null);

  const session = useErpStore((s) => s.session);
  const userRecord = useErpStore((s) => s.userRecord);
  const campuses = useErpStore((s) => s.campuses);
  const classes = useErpStore((s) => s.classes);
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
  const teacherRecord = staff.find(
    (s) =>
      s.id === session.linkedTeacherId ||
      (userRecord?.email && s.email.toLowerCase() === userRecord.email.toLowerCase())
  );

  const visibleNav = React.useMemo(() => {
    const source = adminMode ? ADMIN_NAV_ITEMS : TEACHER_NAV_ITEMS;
    return source.filter((item) =>
      canAccessModule(session.role, item.module, settings.teacherPermissions)
    );
  }, [adminMode, session.role, settings.teacherPermissions]);

  const mainNavItems = visibleNav.filter((n) => n.section === 'main');
  const operationsNavItems = visibleNav.filter((n) => n.section === 'operations');

  const assignedClassIdSet = React.useMemo(
    () => new Set(getEffectiveAssignedClassIds(userRecord, staff, classes)),
    [userRecord, staff, classes]
  );

  const scopedStudents = React.useMemo(() => {
    if (adminMode) return students;
    return students.filter((st) => assignedClassIdSet.has(st.classId));
  }, [adminMode, students, assignedClassIdSet]);

  const searchResults = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { pages: [], students: [] };
    return {
      pages: visibleNav.filter((n) => n.label.toLowerCase().includes(q)).slice(0, 4),
      students: scopedStudents
        .filter(
          (st) =>
            `${st.firstName} ${st.lastName}`.toLowerCase().includes(q) ||
            st.guardian.fatherName.toLowerCase().includes(q) ||
            st.admissionNo.toLowerCase().includes(q) ||
            String(st.rollNo) === q
        )
        .slice(0, 6),
    };
  }, [searchQuery, visibleNav, scopedStudents]);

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
    setMobileSearchOpen(false);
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
    if (location.pathname === '/my-profile') return 'My Profile';
    if (location.pathname === '/cash-desk') return 'Receive Fee';
    const match = visibleNav.find(
      (n) => n.to === location.pathname || (n.to !== '/dashboard' && location.pathname.startsWith(n.to))
    );
    return match?.label ?? 'Dashboard';
  }, [location.pathname, visibleNav]);

  const activePillClass =
    settings.themeAccent === 'cyan'
      ? 'bg-gradient-to-r from-[#0284C7] to-[#06B6D4] text-white shadow-[0_6px_18px_rgba(6,182,212,0.35)]'
      : settings.themeAccent === 'emerald'
      ? 'bg-gradient-to-r from-[#059669] to-[#10B981] text-white shadow-[0_6px_18px_rgba(16,185,129,0.35)]'
      : settings.themeAccent === 'purple'
      ? 'bg-gradient-to-r from-[#6D28D9] to-[#8B5CF6] text-white shadow-[0_6px_18px_rgba(124,58,237,0.35)]'
      : 'bg-gradient-to-r from-[#4F46E5] via-[#6366F1] to-[#0EA5E9] text-white shadow-[0_6px_18px_rgba(79,70,229,0.38)]';

  const getModuleIconTint = (module: ErpModule) => {
    switch (module) {
      case 'dashboard':
      case 'teacher_portal':
        return 'text-[#38BDF8]';
      case 'students':
      case 'add_student':
        return 'text-[#A5B4FC]';
      case 'attendance':
        return 'text-[#34D399]';
      case 'finance':
      case 'cash_desk':
        return 'text-[#FBBF24]';
      case 'complaints':
        return 'text-[#FB923C]';
      case 'reports':
        return 'text-[#C084FC]';
      default:
        return 'text-[#E0E7FF]';
    }
  };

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
          className="group flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-[#E0E7FF]/90 transition-all duration-150 hover:bg-white/12 hover:text-white whitespace-nowrap cursor-pointer"
        >
          <Icon className={cn('h-4 w-4 shrink-0', getModuleIconTint(item.module))} aria-hidden="true" />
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
            'group flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition-all duration-150 whitespace-nowrap',
            activeCheck
              ? activePillClass
              : 'text-[#E0E7FF]/85 hover:bg-white/12 hover:text-white'
          )
        }
      >
        <Icon
          className={cn('h-4 w-4 shrink-0', activeCheck ? 'text-white' : getModuleIconTint(item.module))}
          aria-hidden="true"
        />
        {!compactIconsOnly && <span className="truncate">{item.label}</span>}
        {!compactIconsOnly && item.module === 'complaints' && pendingComplaintsCount > 0 && (
          <span className="ml-auto inline-flex h-4 min-w-[18px] items-center justify-center rounded-full bg-gradient-to-r from-[#F97316] to-[#FB7185] px-1 text-[10px] font-bold text-white tabular-nums shadow-xs">
            {pendingComplaintsCount}
          </span>
        )}
      </NavLink>
    );
  };

  const renderSidebarContent = (isDrawer = false) => {
    const compactIconsOnly = collapsed && !isDrawer;
    return (
      <div className="flex h-full w-full flex-col overflow-hidden bg-gradient-to-b from-[#1E1B4B] via-[#2B2670] to-[#3730A3] text-white shadow-xl">
        {/* Slim Brand Header */}
        <div className="flex h-12 shrink-0 items-center justify-between border-b border-white/12 bg-white/5 px-3">
          <div className="flex items-center gap-2 min-w-0">
            <AcademyLogoMark
              logoUrl={settings.logoUrl}
              academyName={academyName}
              className="h-8 w-8 rounded-lg p-0.5 shadow-sm ring-1 ring-[#38BDF8]/40"
              imgClassName="rounded-md"
              fallbackClassName="rounded-md"
            />
            {!compactIconsOnly && (
              <div className="min-w-0">
                <div className="truncate font-display text-[13px] font-bold tracking-tight text-white">
                  {academyName}
                </div>
                <div className="truncate text-[10px] text-[#7DD3FC] font-medium">
                  {adminMode ? activeCampusLabel : 'Teacher Portal'}
                </div>
              </div>
            )}
          </div>
          {!isDrawer && (
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              className="hidden lg:inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-[#C4C2F0] hover:bg-white/15 hover:text-white transition-colors cursor-pointer shrink-0"
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? <PanelLeftOpen className="h-3.5 w-3.5" /> : <PanelLeftClose className="h-3.5 w-3.5" />}
            </button>
          )}
          {isDrawer && (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="lg:hidden inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#C4C2F0] hover:bg-white/10 hover:text-white cursor-pointer"
              aria-label="Close navigation menu"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Independently Scrollable Navigation Area */}
        <nav
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-2 py-2.5 space-y-3"
          aria-label="Primary Sidebar"
        >
          <div className="space-y-0.5">
            {!compactIconsOnly && (
              <div className="mb-1 px-2.5 text-[10px] font-semibold uppercase tracking-widest text-[#A5A3D8]/70">
                {adminMode ? 'Academic' : 'Workspace'}
              </div>
            )}
            {mainNavItems.map((item) => renderNavLink(item, isDrawer))}
          </div>

          {operationsNavItems.length > 0 && (
            <div className="space-y-0.5">
              {!compactIconsOnly && (
                <div className="mb-1 px-2.5 text-[10px] font-semibold uppercase tracking-widest text-[#A5A3D8]/70">
                  {adminMode ? 'Operations' : 'Fees & Profile'}
                </div>
              )}
              {operationsNavItems.map((item) => renderNavLink(item, isDrawer))}
            </div>
          )}

          {/* Mobile Drawer Quick Context Controls */}
          {isDrawer && (adminMode || canSwitchWorkspace) && (
            <div className="space-y-2 border-t border-white/10 pt-2.5 px-1">
              {adminMode && (
                <div className="space-y-1">
                  <label htmlFor="mobile-campus-filter" className="block text-[10px] font-semibold uppercase tracking-wider text-[#A5A3D8]">
                    Active Campus
                  </label>
                  <select
                    id="mobile-campus-filter"
                    value={selectedCampusId}
                    onChange={(e) => setSelectedCampusId(e.target.value)}
                    className="h-8 w-full rounded-lg border border-white/15 bg-white/10 px-2 text-xs font-medium text-white focus:outline-none focus:ring-2 focus:ring-[#6366F1]"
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
                    className="h-8 w-full rounded-lg border border-white/20 bg-white/10 px-2 text-xs font-semibold text-white focus:outline-none focus:ring-2 focus:ring-[#6366F1]"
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
        <div className="shrink-0 border-t border-white/12 bg-[#1B1746]/80 p-2 space-y-1.5">
          {!compactIconsOnly ? (
            <>
              <div className="flex items-center gap-2 px-1">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#4F46E5] to-[#0EA5E9] text-[10px] font-bold text-white ring-1 ring-white/25 overflow-hidden">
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
                  <div className="truncate text-[10px] text-[#B8B5E8]">
                    {adminMode ? 'Super Admin' : teacherRecord?.designation ?? 'Teacher'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-white/15 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            </>
          ) : (
            <div className="flex flex-col items-center gap-1.5">
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#4F46E5] text-[10px] font-bold text-white ring-1 ring-white/20 overflow-hidden">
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
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white hover:bg-white/15 cursor-pointer"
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
    <div className="min-h-[100dvh] overflow-x-clip bg-[#F4F7FC] text-[#0F172A]">
      {/* Fixed Desktop Sidebar */}
      <aside
        className={cn(
          'hidden lg:flex lg:fixed lg:inset-y-0 lg:left-0 lg:z-40 flex-col transition-[width] duration-200 ease-out no-print',
          collapsed ? 'lg:w-[68px]' : 'lg:w-[224px]'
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
          <aside className="relative z-10 h-[100dvh] w-[248px] max-w-[82vw] shrink-0 shadow-2xl">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Content Area Offset by Fixed Sidebar on Desktop */}
      <div
        className={cn(
          'flex min-w-0 min-h-[100dvh] flex-1 flex-col pb-14 lg:pb-0 transition-[padding] duration-200 ease-out',
          collapsed ? 'lg:pl-[68px]' : 'lg:pl-[224px]'
        )}
      >
        {/* Slim Colorful Sticky Top Navigation Bar */}
        <header className="sticky top-0 z-30 border-b border-[#E0E7FF] bg-white/95 backdrop-blur-xs shadow-[0_1px_8px_rgba(79,70,229,0.05)] no-print">
          <div className="h-[2px] w-full bg-gradient-to-r from-[#4F46E5] via-[#0EA5E9] to-[#F97316]" aria-hidden="true" />
          <div className="flex h-12 items-center justify-between gap-2 px-3 sm:px-4 lg:px-5">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              {/* Mobile drawer button */}
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="lg:hidden inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E0E7FF] bg-[#F5F7FF] text-[#4F46E5] hover:bg-[#EEF2FF] cursor-pointer shrink-0"
                aria-label="Open menu"
              >
                <Menu className="h-4 w-4" />
              </button>

              {/* Mobile Compact Brand + Current Screen Title */}
              <div className="flex items-center gap-2 min-w-0 md:hidden">
                <AcademyLogoMark
                  logoUrl={settings.logoUrl}
                  academyName={academyName}
                  className="h-7 w-7 rounded-lg border border-slate-200 p-0.5 shrink-0"
                  imgClassName="rounded-md"
                  fallbackClassName="rounded-md"
                />
                <span className="truncate font-display text-sm font-bold text-[#1E1B4B]">
                  {currentBreadcrumb}
                </span>
              </div>

              {/* Desktop quick sidebar toggle */}
              <button
                type="button"
                onClick={() => setCollapsed((c) => !c)}
                className="hidden lg:inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-50 hover:text-[#1E1B4B] transition-colors cursor-pointer shrink-0"
                aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              >
                {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
              </button>

              {/* Compact Breadcrumb */}
              <div className="hidden xl:flex items-center gap-1.5 text-xs text-slate-500 whitespace-nowrap shrink-0">
                <span className="font-semibold text-[#1E1B4B]">{academyName}</span>
                <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                <span className="font-medium text-slate-500">{currentBreadcrumb}</span>
              </div>

              {/* Desktop & Tablet Global Search */}
              <div ref={searchBoxRef} className="hidden md:block relative w-full max-w-xs lg:max-w-sm">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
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
                  className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-11 text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F46E5] transition-colors"
                />
                <kbd className="pointer-events-none inline-flex absolute right-2 top-1/2 -translate-y-1/2 items-center rounded border border-slate-200 bg-white px-1 py-0.5 font-mono text-[10px] font-medium text-slate-500">
                  ⌘K
                </kbd>
                {searchOpen && searchQuery.trim().length > 0 && (
                  <div className="absolute left-0 top-9 z-40 w-full min-w-[280px] rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
                    {searchResults.pages.length === 0 && searchResults.students.length === 0 ? (
                      <div className="px-3 py-4 text-center text-xs text-slate-500">
                        No matches found for &ldquo;{searchQuery}&rdquo;
                      </div>
                    ) : (
                      <div className="space-y-2 text-xs">
                        {searchResults.pages.length > 0 && (
                          <div>
                            <div className="px-2 py-1 font-semibold text-slate-500">Pages</div>
                            {searchResults.pages.map((p) => (
                              <button
                                key={p.to}
                                type="button"
                                onClick={() => {
                                  navigate(p.to);
                                  setSearchQuery('');
                                  setSearchOpen(false);
                                }}
                                className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-slate-800 hover:bg-slate-100 cursor-pointer"
                              >
                                <p.icon className="h-3.5 w-3.5 text-[#4F46E5]" />
                                <span>{p.label}</span>
                              </button>
                            ))}
                          </div>
                        )}
                        {searchResults.students.length > 0 && (
                          <div>
                            <div className="px-2 py-1 font-semibold text-slate-500">Students</div>
                            {searchResults.students.map((st) => (
                              <button
                                key={st.id}
                                type="button"
                                onClick={() => {
                                  navigate(`/students/${st.id}`);
                                  setSearchQuery('');
                                  setSearchOpen(false);
                                }}
                                className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left hover:bg-slate-100 cursor-pointer"
                              >
                                <span className="font-medium text-slate-800 truncate pr-2">
                                  {st.firstName} {st.lastName}
                                </span>
                                <span className="font-mono text-[11px] text-slate-500 shrink-0">
                                  Roll #{st.rollNo}
                                </span>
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
            <div className="flex items-center gap-1.5 shrink-0">
              {/* Mobile Search Toggle */}
              <button
                type="button"
                onClick={() => {
                  setMobileSearchOpen((prev) => {
                    const next = !prev;
                    if (next) {
                      window.setTimeout(() => mobileSearchInputRef.current?.focus(), 40);
                    }
                    return next;
                  });
                }}
                className={cn(
                  'md:hidden inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors cursor-pointer',
                  mobileSearchOpen
                    ? 'border-[#4F46E5] bg-[#EEF2FF] text-[#4F46E5]'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                )}
                aria-label="Search students or pages"
              >
                {mobileSearchOpen ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
              </button>

              {/* Dynamic Date Display */}
              <div className="hidden lg:inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#BAE6FD]/80 bg-[#F0F9FF] px-2.5 text-[11px] font-medium text-[#0369A1] whitespace-nowrap">
                <Calendar className="h-3.5 w-3.5 text-[#0EA5E9]" aria-hidden="true" />
                <span>{getFormattedToday()}</span>
              </div>

              {adminMode && (
                <select
                  aria-label="Active Campus Filter"
                  value={selectedCampusId}
                  onChange={(e) => setSelectedCampusId(e.target.value)}
                  className="hidden md:block h-8 max-w-[160px] rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#4F46E5] cursor-pointer"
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
                  <Shield className="pointer-events-none absolute left-2 h-3.5 w-3.5 text-[#4F46E5]" aria-hidden="true" />
                  <select
                    id="role-switcher"
                    aria-label="Portal Switcher"
                    value={normalizedRole}
                    onChange={(e) => handleRoleSwitch(e.target.value as UserRole)}
                    className="h-8 rounded-lg border border-[#C7D2FE] bg-[#EEF2FF] pl-6 pr-2.5 text-xs font-semibold text-[#312E81] focus:outline-none focus:ring-2 focus:ring-[#4F46E5] cursor-pointer"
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
                  className="relative inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-800 hover:bg-[#F5F7FF] hover:border-[#C7D2FE] transition-colors cursor-pointer"
                  aria-label="Notifications"
                >
                  <Bell className="h-4 w-4 text-[#4F46E5]" />
                  {notices.length + pendingComplaintsCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-gradient-to-r from-[#F97316] to-[#FB7185] px-1 text-[9px] font-bold text-white tabular-nums shadow-xs">
                      {notices.length + pendingComplaintsCount}
                    </span>
                  )}
                </button>
                {notifOpen && (
                  <div className="absolute right-0 top-9 z-40 w-[calc(100vw-1.5rem)] max-w-xs sm:w-80 rounded-xl border border-slate-200 bg-white p-3 shadow-xl">
                    <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                      <span className="font-display text-xs font-semibold text-[#1E1B4B]">
                        Academy Alerts &amp; Notices
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          navigate('/complaints');
                        }}
                        className="text-xs font-medium text-[#4F46E5] hover:underline cursor-pointer"
                      >
                        Complaints ({pendingComplaintsCount})
                      </button>
                    </div>
                    <div className="mt-2 max-h-60 space-y-1.5 overflow-y-auto">
                      {notices.length === 0 ? (
                        <div className="px-2 py-4 text-center text-xs text-slate-500">
                          No academy notices posted yet.
                        </div>
                      ) : (
                        notices.slice(0, 4).map((n) => (
                          <div key={n.id} className="rounded-lg bg-slate-50 p-2 text-xs">
                            <div className="font-semibold text-slate-900">{n.title}</div>
                            <div className="mt-0.5 line-clamp-2 text-slate-500">{n.body}</div>
                            <div className="mt-1 text-[10px] text-slate-400">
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
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-1.5 sm:px-2 text-left hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <div className="flex h-5.5 w-5.5 shrink-0 items-center justify-center rounded-full bg-[#4F46E5] text-[10px] font-bold text-white overflow-hidden">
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
                  <div className="max-w-[110px] truncate text-[11px] font-semibold text-slate-900">
                    {session.name}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    {adminMode ? 'Super Admin' : 'Teacher'}
                  </div>
                </div>
              </button>
            </div>
          </div>

          {/* Expandable Mobile Search Row */}
          {mobileSearchOpen && (
            <div className="md:hidden border-t border-slate-100 bg-white px-3 py-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  ref={mobileSearchInputRef}
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search student name, father, roll #..."
                  className="h-8.5 w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                />
                {searchQuery.trim().length > 0 && (
                  <div className="mt-1.5 max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
                    {searchResults.pages.length === 0 && searchResults.students.length === 0 ? (
                      <div className="px-3 py-3 text-center text-xs text-slate-500">
                        No matches found for &ldquo;{searchQuery}&rdquo;
                      </div>
                    ) : (
                      <div className="space-y-1.5 text-xs">
                        {searchResults.pages.map((p) => (
                          <button
                            key={p.to}
                            type="button"
                            onClick={() => {
                              navigate(p.to);
                              setSearchQuery('');
                              setMobileSearchOpen(false);
                            }}
                            className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-slate-800 hover:bg-slate-100 cursor-pointer"
                          >
                            <p.icon className="h-3.5 w-3.5 text-[#4F46E5]" />
                            <span>{p.label}</span>
                          </button>
                        ))}
                        {searchResults.students.map((st) => (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => {
                              navigate(`/students/${st.id}`);
                              setSearchQuery('');
                              setMobileSearchOpen(false);
                            }}
                            className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left hover:bg-slate-100 cursor-pointer"
                          >
                            <span className="font-medium text-slate-800 truncate pr-2">
                              {st.firstName} {st.lastName}
                            </span>
                            <span className="font-mono text-[11px] text-slate-500 shrink-0">
                              Roll #{st.rollNo}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </header>

        {/* Page Viewport */}
        <main className="flex-1 px-3 py-3 sm:px-4 sm:py-4 lg:px-5 lg:py-5">
          <div className="mx-auto max-w-[1400px]">
            <Outlet />
          </div>
        </main>
      </div>

      {/* Slim Mobile App Bottom Navigation Bar */}
      <nav
        aria-label="Mobile Quick Navigation"
        className="fixed bottom-0 left-0 right-0 z-30 grid h-[54px] grid-cols-5 items-center border-t border-[#E0E7FF] bg-white/95 backdrop-blur-xs px-1 shadow-[0_-2px_12px_rgba(30,27,75,0.06)] lg:hidden no-print"
      >
        {[
          { label: 'Home', to: adminMode ? '/dashboard' : '/teacher-portal', icon: LayoutDashboard },
          { label: 'Students', to: '/students', icon: Users },
          { label: 'Attend', to: '/attendance', icon: CheckSquare },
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
                'flex flex-col items-center justify-center gap-0.5 rounded-lg py-1 text-[10px] font-medium cursor-pointer transition-all',
                isAct ? 'text-[#4F46E5] font-bold' : 'text-slate-500 hover:text-[#312E81]'
              )}
            >
              <span
                className={cn(
                  'inline-flex h-6 w-10 items-center justify-center rounded-full transition-colors',
                  isAct ? 'bg-gradient-to-r from-[#EEF2FF] to-[#E0F2FE] text-[#4F46E5]' : ''
                )}
              >
                <Icon className="h-4 w-4" />
              </span>
              <span>{item.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className={cn(
            'flex flex-col items-center justify-center gap-0.5 rounded-lg py-1 text-[10px] font-medium cursor-pointer transition-all',
            mobileOpen ? 'text-[#4F46E5] font-bold' : 'text-slate-500 hover:text-[#312E81]'
          )}
        >
          <span
            className={cn(
              'inline-flex h-6 w-10 items-center justify-center rounded-full transition-colors',
              mobileOpen ? 'bg-gradient-to-r from-[#EEF2FF] to-[#E0F2FE] text-[#4F46E5]' : ''
            )}
          >
            <Menu className="h-4 w-4" />
          </span>
          <span>Menu</span>
        </button>
      </nav>

      {/* Global Centered Add/Edit Student Modal & Connectivity Banner */}
      <StudentFormModal />
      <OnlineStatusBanner />
    </div>
  );
}
