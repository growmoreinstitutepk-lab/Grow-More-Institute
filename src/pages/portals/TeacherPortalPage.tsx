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
import { getEffectiveAssignedClassIds } from '@/lib/permissions';
import { getFixedClassOrder } from '@/data/fixedClasses';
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
  const userRecord = useErpStore((s) => s.userRecord);
  const rawStoredClasses = useErpStore((s) => s.rawStoredClasses);
  const staff = useErpStore((s) => s.staff);
  const classes = useErpStore((s) => s.classes);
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
      : undefined) ??
    staff.find(
      (m) => m.email.trim().toLowerCase() === (session.email ?? '').trim().toLowerCase()
    );

  const assignedClassIds = React.useMemo(
    () => new Set(getEffectiveAssignedClassIds(userRecord, staff, rawStoredClasses)),
    [userRecord, staff, rawStoredClasses]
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

  const assignedClassesList = React.useMemo(
    () =>
      classes
        .filter((c) => assignedClassIds.has(c.id))
        .sort((a, b) => getFixedClassOrder(a.id) - getFixedClassOrder(b.id)),
    [classes, assignedClassIds]
  );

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
    <div className="space-y-3.5 sm:space-y-4">
      {/* Slim Growmore Teacher Portal Banner */}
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
                <span className="font-semibold text-white">Teacher Portal</span>
                <span className="text-white/50">·</span>
                <span className="font-medium text-[#BAE6FD]">
                  {settings.academyName?.trim() || 'Growmore Academy'}
                </span>
                <span className="text-white/75">· {teacher?.designation ?? 'Teacher'}</span>
              </div>
              <h1 className="font-display text-lg sm:text-2xl font-bold tracking-tight text-white leading-tight">
                Welcome, {teacher ? `${teacher.firstName} ${teacher.lastName}` : session.name}
              </h1>
              <p className="max-w-2xl text-[11px] sm:text-xs text-[#E0E7FF] leading-snug">
                {myStudents.length} active students across {assignedClassesList.length}{' '}
                assigned class{assignedClassesList.length === 1 ? '' : 'es'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/students')}
              className="inline-flex h-8 sm:h-9 items-center justify-center gap-1.5 rounded-lg border border-white/25 bg-white/15 px-3 text-xs font-semibold text-white transition-colors hover:bg-white/25 active:scale-[0.98] cursor-pointer"
            >
              <Users className="h-3.5 w-3.5" />
              <span>My Students</span>
            </button>
            {perms.canMarkAttendance && (
              <button
                type="button"
                onClick={() => navigate('/attendance')}
                className="inline-flex h-8 sm:h-9 items-center justify-center gap-1.5 rounded-lg bg-white px-3 text-xs font-semibold text-[#1E1B4B] shadow-xs transition-colors hover:bg-[#F4F7FB] active:scale-[0.98] cursor-pointer"
              >
                <CheckSquare className="h-3.5 w-3.5 text-[#4F46E5]" />
                <span>Attendance</span>
              </button>
            )}
          </div>
        </div>
      </section>

      <IslamicAyatBanner />

      {/* Teacher Overview KPIs */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-1.5">
          <TrendingUp className="h-3.5 w-3.5 text-[#4F46E5]" />
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
            Class Overview
          </h2>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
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
        <div className="space-y-2">
          <div className="flex items-center gap-1.5">
            <Zap className="h-3.5 w-3.5 text-[#4F46E5]" />
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
              Quick Actions
            </h2>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:gap-2.5 lg:grid-cols-4">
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
                    <div className="truncate text-[10px] text-[#64748B]">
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
          <CardContent className="py-6 text-center text-xs text-[#64748B]">
            No classes assigned yet. Ask the Super Admin to assign classes in Settings → Teacher Permissions.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-2.5 sm:gap-3 md:grid-cols-2 lg:grid-cols-3">
          {assignedClassesList.map((cls) => {
            const clsStudents = myStudents.filter((s) => s.classId === cls.id);
            return (
              <Card key={cls.id}>
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center justify-between text-sm sm:text-[15px]">
                    <span>Class {cls.name}</span>
                    <StatusBadge label={`${clsStudents.length} Students`} tone="info" />
                  </CardTitle>
                  <CardDescription>
                    Monthly Tuition: {formatCurrency(cls.monthlyFee, settings.currencySymbol)}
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

      <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-3">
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
                  <div key={st.id} className="flex items-center justify-between px-3.5 py-2 text-xs">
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
                    <div key={student.id} className="flex items-center justify-between px-3.5 py-2 text-xs">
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
                  <div key={rec.id} className="flex items-center justify-between px-3.5 py-2 text-xs">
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
                  <div key={pay.id} className="flex items-center justify-between px-3.5 py-2 text-xs bg-[#F3F6FC]/60">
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
