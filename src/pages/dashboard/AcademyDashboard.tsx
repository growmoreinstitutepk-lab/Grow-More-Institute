import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Banknote,
  BarChart3,
  BellRing,
  CalendarCheck,
  CheckCircle2,
  CheckSquare,
  Coins,
  GraduationCap,
  MessageSquareWarning,
  Phone,
  Plus,
  Receipt,
  Settings,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
  UserX,
  Wallet,
  Zap,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useErpStore } from '@/store/useErpStore';
import { getCurrentMonthIso, getMonthLabel, getTodayIso } from '@/lib/dateUtils';
import {
  calculateAcademyFinanceSummary,
  calculateStudentLedgerSummary,
} from '@/lib/accounting';
import { getFixedClassOrder } from '@/data/fixedClasses';
import { AcademyLogoMark } from '@/components/shared/AcademyLogoMark';
import { StatCard } from '@/components/shared/StatCard';
import { ChartCard } from '@/components/shared/ChartCard';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { IslamicAyatBanner } from '@/components/shared/IslamicAyatBanner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { formatCurrency, formatDate } from '@/lib/utils';

const ATT_COLORS = ['#10B981', '#EF4444', '#F59E0B', '#4F46E5'];

export function AcademyDashboard() {
  const navigate = useNavigate();
  const session = useErpStore((s) => s.session);
  const allUsers = useErpStore((s) => s.allUsers);
  const selectedCampusId = useErpStore((s) => s.selectedCampusId);
  const campuses = useErpStore((s) => s.campuses);
  const academicYears = useErpStore((s) => s.academicYears);
  const staff = useErpStore((s) => s.staff);
  const students = useErpStore((s) => s.students);
  const classes = useErpStore((s) => s.classes);
  const sections = useErpStore((s) => s.sections);
  const feeLedger = useErpStore((s) => s.feeLedger);
  const expenses = useErpStore((s) => s.expenses);
  const otherIncome = useErpStore((s) => s.otherIncome);
  const studentAttendance = useErpStore((s) => s.studentAttendance);
  const disciplineRecords = useErpStore((s) => s.disciplineRecords);
  const notices = useErpStore((s) => s.notices);
  const settings = useErpStore((s) => s.settings);
  const openAddStudentModal = useErpStore((s) => s.openAddStudentModal);

  const [classFilter, setClassFilter] = React.useState('all');

  const todayIso = getTodayIso();
  const currentMonthIso = getCurrentMonthIso();
  const currentMonthLabel = getMonthLabel(currentMonthIso);

  const scopedClasses = React.useMemo(
    () =>
      classes
        .filter((c) => selectedCampusId === 'all' || c.campusId === selectedCampusId)
        .sort((a, b) => getFixedClassOrder(a.id) - getFixedClassOrder(b.id)),
    [classes, selectedCampusId]
  );

  const scopedStudents = React.useMemo(() => {
    return students.filter((s) => {
      if (selectedCampusId !== 'all' && s.campusId !== selectedCampusId) return false;
      if (classFilter !== 'all' && s.classId !== classFilter) return false;
      return true;
    });
  }, [students, selectedCampusId, classFilter]);

  const activeStudents = React.useMemo(
    () => scopedStudents.filter((s) => s.status === 'active'),
    [scopedStudents]
  );

  const activeTeachersCount = React.useMemo(() => {
    const emails = new Set<string>();
    staff
      .filter(
        (m) =>
          m.roleType === 'teacher' &&
          m.status === 'active' &&
          (selectedCampusId === 'all' || m.campusId === selectedCampusId)
      )
      .forEach((m) => emails.add(m.email.trim().toLowerCase() || m.id));
    allUsers
      .filter((u) => u.role === 'teacher')
      .forEach((u) => emails.add(u.email.trim().toLowerCase() || u.uid));
    return emails.size;
  }, [staff, allUsers, selectedCampusId]);

  const currentYear =
    academicYears.find((y) => y.id === settings.currentSessionId) ?? academicYears[0];
  const currentCampus = campuses.find((c) => c.id === selectedCampusId);
  const campusLabel =
    selectedCampusId === 'all'
      ? 'All Campuses'
      : currentCampus?.name ?? 'Main Campus';

  // Reconciled accounting summary
  const finance = React.useMemo(
    () =>
      calculateAcademyFinanceSummary(
        scopedStudents,
        feeLedger,
        expenses,
        otherIncome,
        selectedCampusId,
        currentMonthIso,
        todayIso
      ),
    [scopedStudents, feeLedger, expenses, otherIncome, selectedCampusId, currentMonthIso, todayIso]
  );

  // Today's attendance
  const scopedStudentIds = React.useMemo(
    () => new Set(scopedStudents.map((s) => s.id)),
    [scopedStudents]
  );
  const todayAttendance = React.useMemo(
    () =>
      studentAttendance.filter(
        (a) => a.date === todayIso && scopedStudentIds.has(a.studentId)
      ),
    [studentAttendance, scopedStudentIds, todayIso]
  );

  const todayPresent = todayAttendance.filter((a) => a.status === 'present').length;
  const todayAbsent = todayAttendance.filter((a) => a.status === 'absent').length;
  const todayLate = todayAttendance.filter((a) => a.status === 'late').length;
  const todayLeave = todayAttendance.filter((a) => a.status === 'leave').length;
  const attendancePct =
    todayAttendance.length > 0
      ? Math.round(((todayPresent + todayLate) / todayAttendance.length) * 100)
      : 0;

  // Chart 1: Monthly Fee Collection derived strictly from live feeLedger records
  const feeCollectionTrend = React.useMemo(() => {
    const monthsSet = new Set<string>(
      feeLedger
        .filter((e) => scopedStudentIds.has(e.studentId) && Boolean(e.billingMonth))
        .map((e) => e.billingMonth)
    );
    if (monthsSet.size === 0 && scopedStudents.length === 0) return [];
    monthsSet.add(currentMonthIso);
    return Array.from(monthsSet)
      .sort()
      .slice(-6)
      .map((m) => {
        const mEntries = feeLedger.filter(
          (e) => e.billingMonth === m && scopedStudentIds.has(e.studentId) && !e.isReversed
        );
        const billed = mEntries
          .filter(
            (e) =>
              e.type === 'monthly_tuition' ||
              e.type === 'admission_fee' ||
              e.type === 'test_session_fee' ||
              e.type === 'special_charge' ||
              e.type === 'previous_due'
          )
          .reduce((acc, e) => acc + e.amount, 0);
        const collected = mEntries
          .filter((e) => e.type === 'payment')
          .reduce((acc, e) => acc + e.amount, 0);
        return {
          month: getMonthLabel(m).split(' ')[0].slice(0, 3),
          billed: m === currentMonthIso && billed === 0 ? finance.expectedMonthlyIncome : billed,
          collected,
        };
      });
  }, [feeLedger, scopedStudentIds, scopedStudents.length, currentMonthIso, finance.expectedMonthlyIncome]);

  // Chart 2: Attendance Overview Donut
  const attendanceOverviewData = React.useMemo(
    () => [
      { name: 'Present', value: todayPresent },
      { name: 'Absent', value: todayAbsent },
      { name: 'Late', value: todayLate },
      { name: 'Leave', value: todayLeave },
    ],
    [todayPresent, todayAbsent, todayLate, todayLeave]
  );

  // Chart 3: Class-wise Student Strength
  const classStrengthData = React.useMemo(
    () =>
      scopedClasses.map((cls) => ({
        name: `${cls.name}${
          selectedCampusId === 'all'
            ? ` (${campuses.find((c) => c.id === cls.campusId)?.code ?? ''})`
            : ''
        }`,
        students: scopedStudents.filter((s) => s.classId === cls.id && s.status === 'active')
          .length,
      })),
    [scopedClasses, scopedStudents, selectedCampusId, campuses]
  );

  // Chart 4: Monthly Attendance Trend across available recorded dates
  const attendanceTrendData = React.useMemo(() => {
    const scopedAttendance = studentAttendance.filter((r) => scopedStudentIds.has(r.studentId));
    const dates = Array.from(new Set(scopedAttendance.map((r) => r.date))).sort().slice(-14);
    return dates.map((d) => {
      const dayRecords = scopedAttendance.filter((r) => r.date === d);
      const presentCount = dayRecords.filter(
        (r) => r.status === 'present' || r.status === 'late'
      ).length;
      const pct = dayRecords.length > 0 ? Math.round((presentCount / dayRecords.length) * 100) : 0;
      return {
        date: d.slice(5),
        rate: pct,
      };
    });
  }, [studentAttendance, scopedStudentIds]);

  // 6 Activity Lists
  const recentAdmissions = React.useMemo(
    () =>
      [...scopedStudents]
        .sort((a, b) => b.admissionDate.localeCompare(a.admissionDate))
        .slice(0, 5),
    [scopedStudents]
  );

  const recentPayments = React.useMemo(
    () =>
      feeLedger
        .filter(
          (e) =>
            e.type === 'payment' &&
            !e.isReversed &&
            scopedStudentIds.has(e.studentId)
        )
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 5),
    [feeLedger, scopedStudentIds]
  );

  const absentStudentsToday = React.useMemo(() => {
    return todayAttendance
      .filter((a) => a.status === 'absent')
      .map((a) => {
        const student = students.find((s) => s.id === a.studentId);
        return { record: a, student };
      })
      .filter((item) => Boolean(item.student))
      .slice(0, 6);
  }, [todayAttendance, students]);

  const pendingFeeStudents = React.useMemo(() => {
    return scopedStudents
      .map((st) => {
        const summary = calculateStudentLedgerSummary(
          feeLedger.filter((e) => e.studentId === st.id),
          st.advanceBalance
        );
        return { student: st, summary };
      })
      .filter((row) => row.summary.remainingBalance > 0)
      .sort((a, b) => b.summary.remainingBalance - a.summary.remainingBalance)
      .slice(0, 6);
  }, [scopedStudents, feeLedger]);

  const recentComplaints = React.useMemo(
    () =>
      disciplineRecords
        .filter((d) => scopedStudentIds.has(d.studentId))
        .slice(0, 5),
    [disciplineRecords, scopedStudentIds]
  );

  const quickActions = [
    {
      label: 'Add Student',
      subtitle: 'Enroll new student',
      icon: UserPlus,
      iconBg: 'bg-[#3B82F6]',
      onClick: () => openAddStudentModal(),
    },
    {
      label: 'Take Attendance',
      subtitle: 'Daily roll call register',
      icon: CheckSquare,
      iconBg: 'bg-[#8B5CF6]',
      onClick: () => navigate('/attendance'),
    },
    {
      label: 'Receive Fee',
      subtitle: 'Cash · JazzCash · Easypaisa',
      icon: Receipt,
      iconBg: 'bg-[#F59E0B]',
      onClick: () => navigate('/cash-desk'),
    },
    {
      label: 'Add Complaint',
      subtitle: 'Log student note',
      icon: MessageSquareWarning,
      iconBg: 'bg-[#10B981]',
      onClick: () => navigate('/complaints?action=new'),
    },
    {
      label: 'Reports',
      subtitle: 'Export & summaries',
      icon: BarChart3,
      iconBg: 'bg-[#06B6D4]',
      onClick: () => navigate('/reports'),
    },
    {
      label: 'Academy Settings',
      subtitle: 'Branding & permissions',
      icon: Settings,
      iconBg: 'bg-[#EC4899]',
      onClick: () => navigate('/settings'),
    },
  ];

  return (
    <div className="space-y-3.5 sm:space-y-4">
      {/* Compact Growmore Welcome Banner */}
      <section className="relative overflow-hidden rounded-xl bg-gradient-to-r from-[#1E1B4B] via-[#312E81] to-[#4F46E5] p-3.5 sm:p-5 text-white shadow-sm">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-white/10 blur-2xl"
        />

        <div className="relative flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-2.5 sm:gap-3.5 sm:items-center">
            <AcademyLogoMark
              logoUrl={settings.logoUrl}
              academyName={settings.academyName?.trim() || 'Growmore Academy'}
              className="h-10 w-10 sm:h-12 sm:w-12 rounded-xl p-1 shadow-sm ring-1 ring-white/25"
              imgClassName="rounded-lg"
              fallbackClassName="rounded-lg"
            />
            <div className="min-w-0 space-y-0.5 sm:space-y-1">
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="font-semibold text-white">
                  {settings.academyName?.trim() || 'Growmore Academy'}
                </span>
                <span className="text-white/50">·</span>
                <span className="font-medium text-[#BAE6FD]">{campusLabel}</span>
                {currentYear && (
                  <span className="text-white/75">· Session {currentYear.name}</span>
                )}
              </div>
              <h1 className="font-display text-lg sm:text-2xl font-bold tracking-tight text-white leading-tight">
                Dashboard
              </h1>
              <p className="max-w-2xl text-[11px] sm:text-xs text-[#E0E7FF] leading-snug">
                Welcome, {session.name} · {scopedStudents.length} students across{' '}
                {scopedClasses.length} classes · {activeTeachersCount} teachers ·{' '}
                {currentMonthLabel}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/attendance')}
              className="inline-flex h-8 sm:h-9 items-center justify-center gap-1.5 rounded-lg border border-white/25 bg-white/15 px-3 text-xs font-semibold text-white transition-colors hover:bg-white/25 active:scale-[0.98] cursor-pointer"
            >
              <CheckSquare className="h-3.5 w-3.5" />
              <span>Attendance</span>
            </button>
            <button
              type="button"
              onClick={() => openAddStudentModal()}
              className="inline-flex h-8 sm:h-9 items-center justify-center gap-1.5 rounded-lg bg-white px-3 text-xs font-semibold text-[#1E1B4B] shadow-xs transition-colors hover:bg-[#F4F7FB] active:scale-[0.98] cursor-pointer"
            >
              <UserPlus className="h-3.5 w-3.5 text-[#4F46E5]" />
              <span>Add Student</span>
            </button>
          </div>
        </div>
      </section>

      {/* Verified Quranic Ayat & Urdu Translation Banner */}
      <IslamicAyatBanner />

      {/* Section Kicker + Class Filter */}
      <div className="space-y-2.5 sm:space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <TrendingUp className="h-3.5 w-3.5 text-[#4F46E5]" />
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
              Academy Overview
            </h2>
          </div>

          <div className="w-40 sm:w-48">
            <Select
              aria-label="Filter by Class"
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              options={[
                { value: 'all', label: 'All Classes' },
                ...scopedClasses.map((c) => ({
                  value: c.id,
                  label: `${c.name} (${campuses.find((cm) => cm.id === c.campusId)?.code ?? ''})`,
                })),
              ]}
            />
          </div>
        </div>

        {/* 9 Colorful Clickable KPI Cards (2-col slim on mobile, 3-col on desktop) */}
        <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-3">
          <StatCard
            label="Total Students"
            value={scopedStudents.length}
            subtext={`${scopedClasses.length} active classes`}
            icon={Users}
            tone="blue"
            onClick={() => navigate('/students')}
          />
          <StatCard
            label="Active Students"
            value={activeStudents.length}
            subtext={`${scopedStudents.length - activeStudents.length} inactive/archived`}
            icon={UserCheck}
            tone="purple"
            onClick={() => navigate('/students')}
          />
          <StatCard
            label="Today's Attendance %"
            value={`${attendancePct}%`}
            subtext={`${todayPresent + todayLate}/${todayAttendance.length} marked · ${formatDate(todayIso)}`}
            icon={CalendarCheck}
            tone="green"
            onClick={() => navigate('/attendance')}
          />
          <StatCard
            label="Today's Present"
            value={todayPresent}
            subtext={`+${todayLate} late on ${formatDate(todayIso)}`}
            icon={CheckCircle2}
            tone="cyan"
            onClick={() => navigate('/attendance')}
          />
          <StatCard
            label="Today's Absent"
            value={todayAbsent}
            subtext={`${todayLeave} on approved leave`}
            icon={UserX}
            tone={todayAbsent > 0 ? 'red' : 'green'}
            onClick={() => navigate('/attendance')}
          />
          <StatCard
            label="Monthly Expected Fees"
            value={formatCurrency(finance.expectedMonthlyIncome, settings.currencySymbol)}
            subtext={`Prev dues: ${formatCurrency(finance.previousOutstandingBilled, settings.currencySymbol)}`}
            icon={Wallet}
            tone="blue"
            onClick={() => navigate('/finance')}
          />
          <StatCard
            label="Monthly Collected Fees"
            value={formatCurrency(finance.actualCashCollected, settings.currencySymbol)}
            subtext="Cash, JazzCash & Easypaisa"
            icon={Banknote}
            tone="green"
            onClick={() => navigate('/finance')}
          />
          <StatCard
            label="Pending Fees"
            value={formatCurrency(finance.totalNetReceivables, settings.currencySymbol)}
            subtext={`${pendingFeeStudents.length > 0 ? 'Students with balance due' : 'All dues cleared'}`}
            icon={AlertCircle}
            tone={finance.totalNetReceivables > 0 ? 'orange' : 'green'}
            onClick={() => navigate('/finance')}
          />
          <StatCard
            label="Today's Fee Collection"
            value={formatCurrency(finance.todayCollected, settings.currencySymbol)}
            subtext={`Collected on ${formatDate(todayIso)}`}
            icon={Coins}
            tone="pink"
            className="col-span-2 lg:col-span-1"
            onClick={() => navigate('/cash-desk')}
          />
        </div>
      </div>

      {/* Slim Quick Actions Strip */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5">
          <Zap className="h-3.5 w-3.5 text-[#4F46E5]" />
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
            Quick Actions
          </h2>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
          {quickActions.map((action) => {
            const Icon = action.icon;
            return (
              <button
                key={action.label}
                type="button"
                onClick={action.onClick}
                className="group flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white p-2.5 text-left shadow-[0_1px_4px_rgba(15,23,42,0.03)] transition-all duration-150 hover:border-[#4F46E5]/45 hover:shadow-sm cursor-pointer"
              >
                <span
                  className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white shadow-xs transition-transform duration-150 group-hover:scale-105 ${action.iconBg}`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <div className="truncate text-xs font-bold text-[#1E1B4B]">
                    {action.label}
                  </div>
                  <div className="truncate text-[10px] text-[#64748B]">{action.subtitle}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4 Real-Data Charts */}
      <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-3">
        <ChartCard
          title="Monthly Fee Collection"
          description={`Expected monthly fees vs collected cash (${currentMonthLabel})`}
          className="lg:col-span-2"
        >
          {feeCollectionTrend.length === 0 ? (
            <div className="flex h-48 sm:h-60 flex-col items-center justify-center text-center text-xs text-[#64748B]">
              <p className="font-medium text-[#1E1B4B]">No fee ledger records yet</p>
              <p className="mt-1">Add students or collect fees to see live monthly collection charts.</p>
            </div>
          ) : (
            <div className="h-48 sm:h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={feeCollectionTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(v) => formatCurrency(Number(v ?? 0), settings.currencySymbol)}
                    contentStyle={{ borderRadius: 10, borderColor: '#E2E8F0', fontSize: 12 }}
                  />
                  <Bar dataKey="billed" name="Expected Fees" fill="#4F46E5" radius={[5, 5, 0, 0]} />
                  <Bar dataKey="collected" name="Collected Cash" fill="#10B981" radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>

        <ChartCard
          title="Attendance Overview (Today)"
          description="Present, Absent, Late, and Leave breakdown"
        >
          {todayAttendance.length === 0 ? (
            <div className="flex h-44 sm:h-48 flex-col items-center justify-center text-center text-xs text-[#64748B]">
              <p className="font-medium text-[#25205B]">No attendance marked today</p>
              <p className="mt-1">Open Attendance to mark today&apos;s roll call.</p>
            </div>
          ) : (
            <div className="h-44 sm:h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={attendanceOverviewData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={44}
                    outerRadius={68}
                    paddingAngle={3}
                  >
                    {attendanceOverviewData.map((entry, idx) => (
                      <Cell key={entry.name} fill={ATT_COLORS[idx % ATT_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: 10, borderColor: '#E2E8F0', fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
          <div className="mt-2 grid grid-cols-4 gap-1.5 text-center text-xs">
            {attendanceOverviewData.map((item, idx) => (
              <div key={item.name} className="rounded-lg bg-[#F3F6FC] p-1.5">
                <div className="font-bold tabular-nums" style={{ color: ATT_COLORS[idx] }}>
                  {item.value}
                </div>
                <div className="text-[10px] text-[#64748B]">{item.name}</div>
              </div>
            ))}
          </div>
        </ChartCard>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2">
        <ChartCard
          title="Class-wise Student Strength"
          description="Active students across academy classes"
        >
          {classStrengthData.length === 0 ? (
            <div className="flex h-48 sm:h-56 flex-col items-center justify-center text-center text-xs text-[#64748B]">
              <p className="font-medium text-[#25205B]">No classes configured</p>
              <p className="mt-1">Add classes in Settings to organize student strength.</p>
            </div>
          ) : (
            <div className="h-48 sm:h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={classStrengthData} layout="vertical" margin={{ left: 6 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 11, fill: '#17233B' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 10, borderColor: '#E2E8F0', fontSize: 12 }} />
                  <Bar dataKey="students" name="Students" fill="#8B5CF6" radius={[0, 5, 5, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>

        <ChartCard
          title={`Attendance Trend (${currentMonthLabel})`}
          description="Daily academy attendance % across recorded school days"
        >
          {attendanceTrendData.length === 0 ? (
            <div className="flex h-48 sm:h-56 flex-col items-center justify-center text-center text-xs text-[#64748B]">
              <p className="font-medium text-[#25205B]">No attendance history yet</p>
              <p className="mt-1">Daily attendance trends appear automatically once you save attendance.</p>
            </div>
          ) : (
            <div className="h-48 sm:h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={attendanceTrendData}>
                  <defs>
                    <linearGradient id="attTrendGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#06B6D4" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#06B6D4" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 10, borderColor: '#E2E8F0', fontSize: 12 }} />
                  <Area type="monotone" dataKey="rate" name="Attendance %" stroke="#06B6D4" strokeWidth={2} fill="url(#attTrendGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>
      </div>

      {/* 6 Activity Sections */}
      <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-3">
        {/* 1. Recent Admissions */}
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="flex items-center gap-2 text-sm">
              <GraduationCap className="h-4 w-4 text-[#5B55F4]" />
              Recent Admissions
            </CardTitle>
            <Button variant="ghost" size="sm" onClick={() => navigate('/students')}>
              View All
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-[#E2E8F0]">
              {recentAdmissions.length === 0 ? (
                <div className="px-5 py-6 text-center text-xs text-[#64748B]">
                  No students enrolled yet. Click &ldquo;Add Student&rdquo; to begin.
                </div>
              ) : (
                recentAdmissions.map((st) => {
                  const cls = classes.find((c) => c.id === st.classId);
                  const sec = sections.find((sc) => sc.id === st.sectionId);
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => navigate(`/students/${st.id}`)}
                      className="flex w-full items-center justify-between px-5 py-2.5 text-left text-xs transition-colors hover:bg-[#F3F6FC]/70 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-[#17233B] truncate">
                          {st.firstName} {st.lastName}
                        </div>
                        <div className="text-[#64748B]">
                          {cls?.name ?? 'Class'} {sec ? `(${sec.name})` : ''} · Roll #{st.rollNo}
                        </div>
                      </div>
                      <span className="font-mono text-[11px] text-[#64748B] shrink-0">
                        {formatDate(st.admissionDate)}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </CardContent>
        </Card>

        {/* 2. Recent Fee Payments */}
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="flex items-center gap-2 text-sm">
              <Banknote className="h-4 w-4 text-[#10B981]" />
              Recent Fee Payments
            </CardTitle>
            <Button variant="ghost" size="sm" onClick={() => navigate('/cash-desk')}>
              Receive Fee
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-[#E2E8F0]">
              {recentPayments.length === 0 ? (
                <div className="px-5 py-6 text-center text-xs text-[#64748B]">
                  No fee receipts recorded yet.
                </div>
              ) : (
                recentPayments.map((pay) => {
                  const stu = students.find((s) => s.id === pay.studentId);
                  return (
                    <div key={pay.id} className="flex items-center justify-between px-3.5 py-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-semibold text-[#17233B] truncate">
                          {stu ? `${stu.firstName} ${stu.lastName}` : pay.studentId}
                        </div>
                        <div className="text-[#64748B]">
                          {pay.receiptNo} · {pay.paymentMethod} · {formatDate(pay.date)}
                        </div>
                      </div>
                      <span className="font-mono font-bold text-[#059669] tabular-nums shrink-0">
                        {formatCurrency(pay.amount, settings.currencySymbol)}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </CardContent>
        </Card>

        {/* 3. Today's Absent Students */}
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="flex items-center gap-2 text-sm">
              <UserX className="h-4 w-4 text-[#EF4444]" />
              Today&apos;s Absent Students ({todayAbsent})
            </CardTitle>
            <Button variant="ghost" size="sm" onClick={() => navigate('/attendance')}>
              Register
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-[#E2E8F0]">
              {absentStudentsToday.length === 0 ? (
                <div className="px-5 py-6 text-center text-xs text-[#64748B]">
                  Zero absent students today.
                </div>
              ) : (
                absentStudentsToday.map(({ record, student }) => {
                  const cls = classes.find((c) => c.id === student!.classId);
                  return (
                    <div key={record.id} className="flex items-center justify-between px-3.5 py-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-semibold text-[#17233B] truncate">
                          {student!.firstName} {student!.lastName}
                        </div>
                        <div className="text-[#64748B]">
                          {cls?.name} · Roll #{student!.rollNo}
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#DC2626] shrink-0">
                        <Phone className="h-3 w-3" />
                        {student!.guardian.fatherPhone}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </CardContent>
        </Card>

        {/* 4. Pending Fee Students */}
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="flex items-center gap-2 text-sm">
              <Wallet className="h-4 w-4 text-[#F59E0B]" />
              Pending Fee Students
            </CardTitle>
            <Button variant="ghost" size="sm" onClick={() => navigate('/finance')}>
              Fee Ledger
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-[#E2E8F0]">
              {pendingFeeStudents.length === 0 ? (
                <div className="px-5 py-6 text-center text-xs text-[#64748B]">
                  No pending fee balances.
                </div>
              ) : (
                pendingFeeStudents.map(({ student, summary }) => {
                  const cls = classes.find((c) => c.id === student.classId);
                  return (
                    <button
                      key={student.id}
                      type="button"
                      onClick={() => navigate(`/cash-desk?studentId=${student.id}`)}
                      className="flex w-full items-center justify-between px-5 py-2.5 text-left text-xs transition-colors hover:bg-[#F3F6FC]/70 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-[#17233B] truncate">
                          {student.firstName} {student.lastName}
                        </div>
                        <div className="text-[#64748B]">
                          {cls?.name ?? 'Class'} · {summary.displayFeeStatus}
                        </div>
                      </div>
                      <span className="font-mono font-bold text-[#DC2626] tabular-nums shrink-0">
                        {formatCurrency(summary.remainingBalance, settings.currencySymbol)}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </CardContent>
        </Card>

        {/* 5. Recent Complaints */}
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="flex items-center gap-2 text-sm">
              <MessageSquareWarning className="h-4 w-4 text-[#8B5CF6]" />
              Recent Complaints
            </CardTitle>
            <Button variant="ghost" size="sm" onClick={() => navigate('/complaints')}>
              Manage
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-[#E2E8F0]">
              {recentComplaints.length === 0 ? (
                <div className="px-5 py-6 text-center text-xs text-[#64748B]">
                  No complaints logged yet.
                </div>
              ) : (
                recentComplaints.map((rec) => {
                  const stu = students.find((s) => s.id === rec.studentId);
                  return (
                    <div key={rec.id} className="flex items-center justify-between px-3.5 py-2 text-xs">
                      <div className="min-w-0 pr-2">
                        <div className="font-semibold text-[#17233B] truncate">{rec.title}</div>
                        <div className="text-[#64748B]">
                          {stu ? `${stu.firstName} ${stu.lastName}` : 'Student'} · {rec.complaintCategory ?? 'Complaint'}
                        </div>
                      </div>
                      <StatusBadge
                        label={
                          rec.status === 'in_progress'
                            ? 'In Progress'
                            : rec.status === 'pending'
                            ? 'Pending'
                            : 'Resolved'
                        }
                      />
                    </div>
                  );
                })
              )}
            </div>
          </CardContent>
        </Card>

        {/* 6. Important Academy Notices */}
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="flex items-center gap-2 text-sm">
              <BellRing className="h-4 w-4 text-[#EC4899]" />
              Important Academy Notices
            </CardTitle>
            <Button variant="ghost" size="sm" onClick={() => navigate('/settings')}>
              <Plus className="h-3.5 w-3.5" />
              Settings
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-[#E2E8F0]">
              {notices.length === 0 ? (
                <div className="px-5 py-6 text-center text-xs text-[#64748B]">
                  No notices published yet. Publish notices from Settings.
                </div>
              ) : (
                notices.map((n) => (
                  <div key={n.id} className="px-3.5 py-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#25205B] truncate">{n.title}</span>
                      <StatusBadge label={n.category} tone="info" />
                    </div>
                    <p className="mt-1 line-clamp-2 text-[#64748B]">{n.body}</p>
                    <div className="mt-1 text-[11px] text-[#94A3B8]">
                      {formatDate(n.createdAt)} · {n.author}
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
