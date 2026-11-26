import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookOpen,
  CheckCircle2,
  CheckSquare,
  MessageSquareWarning,
  Phone,
  Receipt,
  TrendingUp,
  UserPlus,
  Users,
  UserX,
  Wallet,
  Zap,
} from 'lucide-react';
import { useErpStore } from '@/store/useErpStore';
import { getTodayIso } from '@/lib/dateUtils';
import { calculateStudentLedgerSummary } from '@/lib/accounting';
import { AcademyLogoMark } from '@/components/shared/AcademyLogoMark';
import { StatCard } from '@/components/shared/StatCard';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { IslamicAyatBanner } from '@/components/shared/IslamicAyatBanner';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { formatCurrency, formatDate } from '@/lib/utils';

export function TeacherPortalPage() {
  const navigate = useNavigate();
  const session = useErpStore((s) => s.session);
  const staff = useErpStore((s) => s.staff);
  const classes = useErpStore((s) => s.classes);
  const sections = useErpStore((s) => s.sections);
  const students = useErpStore((s) => s.students);
  const studentAttendance = useErpStore((s) => s.studentAttendance);
  const feeLedger = useErpStore((s) => s.feeLedger);
  const disciplineRecords = useErpStore((s) => s.disciplineRecords);
  const settings = useErpStore((s) => s.settings);
  const openAddStudentModal = useErpStore((s) => s.openAddStudentModal);

  const perms = settings.teacherPermissions;

  const teacher =
    (session.linkedTeacherId
      ? staff.find((m) => m.id === session.linkedTeacherId)
      : undefined) ?? staff.find((m) => m.roleType === 'teacher');

  const assignedClassIds = React.useMemo(
    () => new Set(teacher?.assignedClassIds ?? []),
    [teacher]
  );

  const myStudents = React.useMemo(
    () =>
      students.filter((s) => assignedClassIds.has(s.classId) && s.status === 'active'),
    [students, assignedClassIds]
  );

  const myStudentIds = React.useMemo(
    () => new Set(myStudents.map((s) => s.id)),
    [myStudents]
  );

  const latestDate = getTodayIso();
  const todayRecords = React.useMemo(
    () =>
      studentAttendance.filter(
        (a) => a.date === latestDate && myStudentIds.has(a.studentId)
      ),
    [studentAttendance, myStudentIds, latestDate]
  );
  const presentCount = todayRecords.filter(
    (r) => r.status === 'present' || r.status === 'late'
  ).length;
  const absentStudents = React.useMemo(
    () =>
      todayRecords
        .filter((r) => r.status === 'absent')
        .map((r) => students.find((s) => s.id === r.studentId))
        .filter((s): s is NonNullable<typeof s> => Boolean(s)),
    [todayRecords, students]
  );

  const pendingFeeStudents = React.useMemo(() => {
    if (!perms.canViewFees) return [];
    return myStudents
      .map((st) => ({
        student: st,
        summary: calculateStudentLedgerSummary(
          feeLedger.filter((e) => e.studentId === st.id),
          st.advanceBalance
        ),
      }))
      .filter((r) => r.summary.remainingBalance > 0)
      .sort((a, b) => b.summary.remainingBalance - a.summary.remainingBalance)
      .slice(0, 6);
  }, [myStudents, feeLedger, perms.canViewFees]);

  const recentPayments = React.useMemo(() => {
    if (!perms.canViewFees) return [];
    return feeLedger
      .filter(
        (e) =>
          e.type === 'payment' && !e.isReversed && myStudentIds.has(e.studentId)
      )
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 5);
  }, [feeLedger, myStudentIds, perms.canViewFees]);

  const myComplaints = React.useMemo(
    () =>
      disciplineRecords
        .filter((d) => myStudentIds.has(d.studentId))
        .slice(0, 5),
    [disciplineRecords, myStudentIds]
  );

  const assignedClassesList = classes.filter((c) => assignedClassIds.has(c.id));

  const quickActions = [
    perms.canMarkAttendance && {
      label: 'Take Attendance',
      subtitle: 'Assigned classes',
      icon: CheckSquare,
      iconBg: 'bg-[#10B981]',
      onClick: () => navigate('/attendance'),
    },
    perms.canAddStudent && {
      label: 'Add Student',
      subtitle: 'Enroll in your class',
      icon: UserPlus,
      iconBg: 'bg-[#3B82F6]',
      onClick: () => openAddStudentModal(),
    },
    perms.canReceiveFee && {
      label: 'Receive Fee',
      subtitle: 'Generate receipt',
      icon: Receipt,
      iconBg: 'bg-[#06B6D4]',
      onClick: () => navigate('/cash-desk'),
    },
    perms.canSubmitComplaints && {
      label: 'Add Complaint',
      subtitle: 'Report student issue',
      icon: MessageSquareWarning,
      iconBg: 'bg-[#F59E0B]',
      onClick: () => navigate('/complaints?action=new'),
    },
  ].filter(Boolean) as {
    label: string;
    subtitle: string;
    icon: typeof CheckSquare;
    iconBg: string;
    onClick: () => void;
  }[];

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Modern Growmore Teacher Portal Welcome Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#1E1B4B] via-[#312E81] to-[#4F46E5] p-4 sm:p-6 text-white shadow-md">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-52 w-52 rounded-full bg-white/10 blur-2xl"
        />

        <div className="relative flex flex-col gap-3.5 sm:gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3 sm:gap-4 sm:items-center">
            <AcademyLogoMark
              logoUrl={settings.logoUrl}
              academyName={settings.academyName?.trim() || 'Growmore Academy'}
              className="h-12 w-12 sm:h-16 sm:w-16 rounded-xl sm:rounded-2xl p-1 sm:p-1.5 shadow-md ring-1 ring-white/25"
              imgClassName="rounded-lg sm:rounded-xl"
              fallbackClassName="rounded-lg sm:rounded-xl"
            />
            <div className="min-w-0 space-y-1 sm:space-y-1.5">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs">
                <span className="inline-flex items-center rounded-md bg-[#161345]/85 px-2 py-0.5 font-semibold text-white">
                  Teacher Portal
                </span>
                <span className="font-medium text-[#BAE6FD]">
                  {settings.academyName?.trim() || 'Growmore Academy'}
                </span>
                <span className="text-white/75">· {teacher?.designation ?? 'Teacher'}</span>
              </div>
              <h1 className="font-display text-xl sm:text-[28px] font-bold tracking-tight text-white leading-tight">
                Welcome, {teacher ? `${teacher.firstName} ${teacher.lastName}` : session.name}
              </h1>
              <p className="max-w-2xl text-xs sm:text-sm text-[#E0E7FF] leading-relaxed">
                Managing {myStudents.length} active students across {assignedClassesList.length}{' '}
                assigned class{assignedClassesList.length === 1 ? '' : 'es'} · Scoped strictly to
                your assigned classes &amp; sections.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/students')}
              className="inline-flex h-9 sm:h-10 items-center justify-center gap-1.5 sm:gap-2 rounded-xl border border-white/25 bg-white/15 px-3 sm:px-4 text-xs sm:text-sm font-semibold text-white backdrop-blur-xs transition-all hover:bg-white/25 active:scale-[0.98] cursor-pointer"
            >
              <Users className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              <span>My Students</span>
            </button>
            {perms.canMarkAttendance && (
              <button
                type="button"
                onClick={() => navigate('/attendance')}
                className="inline-flex h-9 sm:h-10 items-center justify-center gap-1.5 sm:gap-2 rounded-xl bg-white px-3 sm:px-4 text-xs sm:text-sm font-semibold text-[#1E1B4B] shadow-sm transition-all hover:bg-[#F4F7FB] active:scale-[0.98] cursor-pointer"
              >
                <CheckSquare className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#4F46E5]" />
                <span>Attendance</span>
              </button>
            )}
          </div>
        </div>
      </section>

      <IslamicAyatBanner />

      {/* Teacher Overview KPIs */}
      <div className="space-y-3.5">
        <div className="flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-[#4F46E5]" />
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
            Class Overview
          </h2>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4">
          <StatCard
            label="Assigned Classes"
            value={assignedClassesList.length}
            subtext={assignedClassesList.map((c) => c.name).join(', ') || 'None'}
            icon={BookOpen}
            tone="purple"
          />
          <StatCard
            label="Assigned Students"
            value={myStudents.length}
            subtext="Active roster in your classes"
            icon={Users}
            tone="blue"
            onClick={() => navigate('/students')}
          />
          <StatCard
            label="Today's Attendance"
            value={
              todayRecords.length > 0
                ? `${Math.round((presentCount / todayRecords.length) * 100)}%`
                : '—'
            }
            subtext={`${presentCount}/${todayRecords.length} Present · ${absentStudents.length} Absent`}
            icon={CheckCircle2}
            tone="green"
            onClick={perms.canMarkAttendance ? () => navigate('/attendance') : undefined}
          />
          {perms.canViewFees ? (
            <StatCard
              label="Pending Fee Students"
              value={pendingFeeStudents.length}
              subtext="Students with balance due"
              icon={Wallet}
              tone="orange"
              onClick={() => navigate('/finance')}
            />
          ) : (
            <StatCard
              label="My Complaints Logged"
              value={myComplaints.length}
              subtext="Scoped to assigned students"
              icon={MessageSquareWarning}
              tone="orange"
              onClick={() => navigate('/complaints')}
            />
          )}
        </div>
      </div>

      {/* Permission-Aware Quick Actions */}
      {quickActions.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Zap className="h-4 w-4 text-[#4F46E5]" />
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
              Quick Actions
            </h2>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
            {quickActions.map((action) => {
              const Icon = action.icon;
              return (
                <button
                  key={action.label}
                  type="button"
                  onClick={action.onClick}
                  className="group flex items-center gap-2.5 sm:gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-2.5 sm:p-3.5 text-left shadow-[0_2px_10px_rgba(15,23,42,0.03)] transition-all duration-150 hover:-translate-y-0.5 hover:border-[#4F46E5]/45 hover:shadow-md cursor-pointer"
                >
                  <span
                    className={`inline-flex h-8 w-8 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-lg sm:rounded-xl text-white shadow-xs transition-transform duration-150 group-hover:scale-105 ${action.iconBg}`}
                  >
                    <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-xs sm:text-sm font-bold text-[#1E1B4B]">
                      {action.label}
                    </div>
                    <div className="truncate text-[10px] sm:text-[11px] text-[#64748B]">
                      {action.subtitle}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Assigned Classes Cards */}
      {assignedClassesList.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-xs text-[#64748B]">
            No classes assigned yet. Ask the Super Admin to assign your classes in the Teachers module.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {assignedClassesList.map((cls) => {
            const clsStudents = myStudents.filter((s) => s.classId === cls.id);
            const clsSections = sections.filter((sc) => sc.classId === cls.id);
            return (
              <Card key={cls.id}>
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center justify-between text-base">
                    <span>{cls.name}</span>
                    <StatusBadge label={`${clsStudents.length} Students`} tone="info" />
                  </CardTitle>
                  <CardDescription>
                    Sections: {clsSections.map((s) => s.name).join(', ') || 'None'}
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-wrap gap-2 pt-2">
                  <Button size="sm" variant="outline" onClick={() => navigate('/students')}>
                    Roster
                  </Button>
                  {perms.canMarkAttendance && (
                    <Button size="sm" variant="primary" onClick={() => navigate('/attendance')}>
                      Mark Attendance
                    </Button>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Absent Students */}
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="flex items-center gap-2 text-sm">
              <UserX className="h-4 w-4 text-[#EF4444]" />
              Absent Students Today ({absentStudents.length})
            </CardTitle>
            {perms.canMarkAttendance && (
              <Button size="sm" variant="ghost" onClick={() => navigate('/attendance')}>
                Open Register
              </Button>
            )}
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-[#E2E8F0]">
              {absentStudents.length === 0 ? (
                <div className="px-5 py-6 text-center text-xs text-[#64748B]">
                  All assigned students are present today.
                </div>
              ) : (
                absentStudents.map((st) => (
                  <div key={st.id} className="flex items-center justify-between px-5 py-2.5 text-xs">
                    <div>
                      <div className="font-semibold text-[#17233B]">
                        {st.firstName} {st.lastName}
                      </div>
                      <div className="text-[#64748B]">
                        {classes.find((c) => c.id === st.classId)?.name} · Roll #{st.rollNo}
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#DC2626]">
                      <Phone className="h-3 w-3" />
                      {st.guardian.fatherPhone}
                    </span>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        {/* Pending Fee Students or Recent Complaints */}
        {perms.canViewFees ? (
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <CardTitle className="flex items-center gap-2 text-sm">
                <Wallet className="h-4 w-4 text-[#F59E0B]" />
                Pending Fee Students
              </CardTitle>
              {perms.canReceiveFee && (
                <Button size="sm" variant="ghost" onClick={() => navigate('/cash-desk')}>
                  Receive Fee
                </Button>
              )}
            </CardHeader>
            <CardContent className="p-0">
              <div className="divide-y divide-[#E2E8F0]">
                {pendingFeeStudents.length === 0 ? (
                  <div className="px-5 py-6 text-center text-xs text-[#64748B]">
                    No pending fee balances in your classes.
                  </div>
                ) : (
                  pendingFeeStudents.map(({ student, summary }) => (
                    <div key={student.id} className="flex items-center justify-between px-5 py-2.5 text-xs">
                      <div>
                        <div className="font-semibold text-[#17233B]">
                          {student.firstName} {student.lastName}
                        </div>
                        <div className="text-[#64748B]">
                          Roll #{student.rollNo} · {summary.displayFeeStatus}
                        </div>
                      </div>
                      <span className="font-mono font-bold text-[#DC2626] tabular-nums">
                        {formatCurrency(summary.remainingBalance, settings.currencySymbol)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        ) : null}

        {/* Recent Payments & Complaints */}
        <Card className={perms.canViewFees ? '' : 'lg:col-span-2'}>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="flex items-center gap-2 text-sm">
              <MessageSquareWarning className="h-4 w-4 text-[#8B5CF6]" />
              Recent Complaints &amp; Receipts
            </CardTitle>
            {perms.canSubmitComplaints && (
              <Button size="sm" variant="ghost" onClick={() => navigate('/complaints')}>
                All Complaints
              </Button>
            )}
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-[#E2E8F0]">
              {myComplaints.length === 0 && recentPayments.length === 0 && (
                <div className="px-5 py-6 text-center text-xs text-[#64748B]">
                  No complaints or fee receipts recorded yet.
                </div>
              )}
              {myComplaints.map((rec) => {
                const st = students.find((s) => s.id === rec.studentId);
                return (
                  <div key={rec.id} className="flex items-center justify-between px-5 py-2.5 text-xs">
                    <div className="min-w-0 pr-2">
                      <div className="font-semibold text-[#17233B] truncate">{rec.title}</div>
                      <div className="text-[#64748B]">
                        {st ? `${st.firstName} ${st.lastName}` : 'Student'} · {formatDate(rec.date)}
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
              })}
              {recentPayments.slice(0, 2).map((pay) => {
                const st = students.find((s) => s.id === pay.studentId);
                return (
                  <div key={pay.id} className="flex items-center justify-between px-5 py-2.5 text-xs bg-[#F3F6FC]/60">
                    <div className="min-w-0">
                      <div className="font-semibold text-[#059669] truncate">
                        Fee Paid: {st ? `${st.firstName} ${st.lastName}` : pay.studentId}
                      </div>
                      <div className="text-[#64748B]">
                        {pay.receiptNo} · {pay.paymentMethod}
                      </div>
                    </div>
                    <span className="font-mono font-bold text-[#059669] tabular-nums">
                      {formatCurrency(pay.amount, settings.currencySymbol)}
                    </span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
