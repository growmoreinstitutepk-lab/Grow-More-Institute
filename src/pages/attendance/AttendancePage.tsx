import * as React from 'react';
import {
  ArrowUpDown,
  Calendar,
  CalendarCheck,
  CheckCheck,
  CheckCircle2,
  Clock,
  Download,
  Phone,
  Printer,
  Search,
  UserCheck,
  UserX,
  XCircle,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useErpStore } from '@/store/useErpStore';
import type { AttendanceStatus } from '@/types/erp';
import { isAdminRole } from '@/lib/permissions';
import { exportToCsv } from '@/lib/exportUtils';
import {
  getDaysAgoIso,
  getDaysInMonth,
  getMonthLabel,
  getTodayIso,
} from '@/lib/dateUtils';
import { formatDate } from '@/lib/utils';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatCard } from '@/components/shared/StatCard';
import { EmptyState } from '@/components/shared/EmptyState';
import { ChartCard } from '@/components/shared/ChartCard';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';

const STATUS_BUTTONS: {
  value: AttendanceStatus;
  label: string;
  activeClass: string;
}[] = [
  {
    value: 'present',
    label: 'Present',
    activeClass: 'border-[#16A34A] bg-[#16A34A] text-white shadow-xs',
  },
  {
    value: 'absent',
    label: 'Absent',
    activeClass: 'border-[#DC2626] bg-[#DC2626] text-white shadow-xs',
  },
  {
    value: 'late',
    label: 'Late',
    activeClass: 'border-[#F59E0B] bg-[#F59E0B] text-white shadow-xs',
  },
  {
    value: 'leave',
    label: 'Leave',
    activeClass: 'border-[#5B55F4] bg-[#5B55F4] text-white shadow-xs',
  },
];

export function AttendancePage() {
  const session = useErpStore((s) => s.session);
  const selectedCampusId = useErpStore((s) => s.selectedCampusId);
  const campuses = useErpStore((s) => s.campuses);
  const classes = useErpStore((s) => s.classes);
  const sections = useErpStore((s) => s.sections);
  const staff = useErpStore((s) => s.staff);
  const students = useErpStore((s) => s.students);
  const studentAttendance = useErpStore((s) => s.studentAttendance);
  const markStudentAttendance = useErpStore((s) => s.markStudentAttendance);

  const adminMode = isAdminRole(session.role);
  const teacherRecord = staff.find((m) => m.id === session.linkedTeacherId);
  const assignedClassIds = React.useMemo(
    () => new Set(teacherRecord?.assignedClassIds ?? []),
    [teacherRecord]
  );

  const availableClasses = React.useMemo(
    () =>
      classes.filter((c) => {
        if (!adminMode && !assignedClassIds.has(c.id)) return false;
        if (selectedCampusId !== 'all' && c.campusId !== selectedCampusId) return false;
        return true;
      }),
    [classes, adminMode, assignedClassIds, selectedCampusId]
  );

  const [attDate, setAttDate] = React.useState(getTodayIso);
  const [selectedClassId, setSelectedClassId] = React.useState<string>('all');
  const [selectedSectionId, setSelectedSectionId] = React.useState<string>('all');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<'all' | AttendanceStatus>('all');
  const [sortBy, setSortBy] = React.useState<'roll' | 'name'>('roll');
  const [lastSavedSummary, setLastSavedSummary] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  // Date-range state for Reports & Absent tab
  const [rangeStart, setRangeStart] = React.useState(() => getDaysAgoIso(13));
  const [rangeEnd, setRangeEnd] = React.useState(getTodayIso);

  const scopedActiveStudents = React.useMemo(() => {
    return students.filter((s) => {
      if (s.status !== 'active') return false;
      if (!adminMode && !assignedClassIds.has(s.classId)) return false;
      if (selectedCampusId !== 'all' && s.campusId !== selectedCampusId) return false;
      if (selectedClassId !== 'all' && s.classId !== selectedClassId) return false;
      if (selectedSectionId !== 'all' && s.sectionId !== selectedSectionId) return false;
      return true;
    });
  }, [students, adminMode, assignedClassIds, selectedCampusId, selectedClassId, selectedSectionId]);

  const [draftStatuses, setDraftStatuses] = React.useState<Record<string, AttendanceStatus>>({});
  const [draftRemarks, setDraftRemarks] = React.useState<Record<string, string>>({});

  React.useEffect(() => {
    const nextStatus: Record<string, AttendanceStatus> = {};
    const nextRemarks: Record<string, string> = {};
    for (const stu of scopedActiveStudents) {
      const existing = studentAttendance.find(
        (a) => a.date === attDate && a.studentId === stu.id
      );
      nextStatus[stu.id] = existing?.status ?? 'present';
      nextRemarks[stu.id] = existing?.remarks ?? '';
    }
    setDraftStatuses(nextStatus);
    setDraftRemarks(nextRemarks);
  }, [attDate, scopedActiveStudents, studentAttendance]);

  // Filtered & sorted rows for the Daily Fast Register
  const visibleStudents = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedActiveStudents
      .filter((s) => {
        if (statusFilter !== 'all' && (draftStatuses[s.id] ?? 'present') !== statusFilter) {
          return false;
        }
        if (!q) return true;
        return (
          `${s.firstName} ${s.lastName}`.toLowerCase().includes(q) ||
          s.admissionNo.toLowerCase().includes(q) ||
          String(s.rollNo) === q
        );
      })
      .sort((a, b) => {
        if (sortBy === 'name') {
          return `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`);
        }
        if (a.classId !== b.classId) return a.classId.localeCompare(b.classId);
        return a.rollNo - b.rollNo;
      });
  }, [scopedActiveStudents, statusFilter, draftStatuses, searchQuery, sortBy]);

  // Live summary counts from draft state
  const draftSummary = React.useMemo(() => {
    let present = 0;
    let absent = 0;
    let late = 0;
    let leave = 0;
    for (const s of scopedActiveStudents) {
      const st = draftStatuses[s.id] ?? 'present';
      if (st === 'present') present++;
      else if (st === 'absent') absent++;
      else if (st === 'late') late++;
      else if (st === 'leave') leave++;
    }
    const total = scopedActiveStudents.length;
    const pct = total > 0 ? Math.round(((present + late) / total) * 100) : 0;
    return { total, present, absent, late, leave, pct };
  }, [scopedActiveStudents, draftStatuses]);

  const handleBulkSet = (status: AttendanceStatus) => {
    const next = { ...draftStatuses };
    for (const s of visibleStudents) {
      next[s.id] = status;
    }
    setDraftStatuses(next);
    toast.info(`Marked ${visibleStudents.length} displayed students as ${status.toUpperCase()}`);
  };

  const handleSaveAttendance = async () => {
    if (scopedActiveStudents.length === 0 || saving) return;
    setSaving(true);
    try {
      await markStudentAttendance(
        scopedActiveStudents.map((s) => ({
          studentId: s.id,
          campusId: s.campusId,
          classId: s.classId,
          sectionId: s.sectionId,
          date: attDate,
          status: draftStatuses[s.id] ?? 'present',
          remarks: draftRemarks[s.id]?.trim() || undefined,
        }))
      );
      const summaryText = `Saved ${draftSummary.total} students for ${formatDate(attDate)} — ${draftSummary.present} Present, ${draftSummary.absent} Absent, ${draftSummary.late} Late, ${draftSummary.leave} Leave (${draftSummary.pct}%)`;
      setLastSavedSummary(summaryText);
      toast.success(summaryText);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save attendance to Firebase.');
    } finally {
      setSaving(false);
    }
  };

  // Monthly register dates
  const recordedDates = React.useMemo(
    () => Array.from(new Set(studentAttendance.map((a) => a.date))).sort(),
    [studentAttendance]
  );

  // Dynamic calendar cells for active month of attDate
  const calendarMonthIso = attDate.slice(0, 7);
  const calendarMonthLabel = getMonthLabel(calendarMonthIso);
  const calendarLeadingBlankDays = React.useMemo(() => {
    const [y, m] = calendarMonthIso.split('-').map(Number);
    if (!y || !m) return 0;
    return new Date(y, m - 1, 1).getDay();
  }, [calendarMonthIso]);

  const monthCalendarDays = React.useMemo(() => {
    const scopedIds = new Set(scopedActiveStudents.map((s) => s.id));
    return getDaysInMonth(calendarMonthIso).map(({ date, day }) => {
      const recs = studentAttendance.filter(
        (r) => r.date === date && scopedIds.has(r.studentId)
      );
      const present = recs.filter((r) => r.status === 'present' || r.status === 'late').length;
      return {
        date,
        day,
        pct: recs.length > 0 ? Math.round((present / recs.length) * 100) : null,
        present,
        total: recs.length,
      };
    });
  }, [calendarMonthIso, scopedActiveStudents, studentAttendance]);

  // Date-range analytics & Absent contact list
  const rangeAttendance = React.useMemo(() => {
    const scopedIds = new Set(scopedActiveStudents.map((s) => s.id));
    return studentAttendance.filter(
      (r) => r.date >= rangeStart && r.date <= rangeEnd && scopedIds.has(r.studentId)
    );
  }, [studentAttendance, rangeStart, rangeEnd, scopedActiveStudents]);

  const classAnalytics = React.useMemo(
    () =>
      availableClasses.map((cls) => {
        const recs = rangeAttendance.filter((a) => a.classId === cls.id);
        const present = recs.filter((a) => a.status === 'present' || a.status === 'late').length;
        return {
          name: cls.name,
          rate: recs.length > 0 ? Math.round((present / recs.length) * 100) : 0,
        };
      }),
    [availableClasses, rangeAttendance]
  );

  const absentStudentsForSelectedDate = React.useMemo(() => {
    return scopedActiveStudents
      .filter((s) => (draftStatuses[s.id] ?? 'present') === 'absent')
      .sort((a, b) => a.rollNo - b.rollNo);
  }, [scopedActiveStudents, draftStatuses]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Attendance Management"
        description="Fast daily attendance register, monthly calendar, and parent absence follow-up."
        breadcrumbs={[{ label: adminMode ? 'Super Admin' : 'Teacher Portal' }, { label: 'Attendance' }]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              onClick={() => {
                exportToCsv(
                  `attendance_${attDate}`,
                  ['Roll No', 'Admission No', 'Student', 'Class', 'Date', 'Status', 'Remarks'],
                  visibleStudents.map((s) => [
                    s.rollNo,
                    s.admissionNo,
                    `${s.firstName} ${s.lastName}`,
                    classes.find((c) => c.id === s.classId)?.name ?? '',
                    attDate,
                    draftStatuses[s.id] ?? 'present',
                    draftRemarks[s.id] ?? '',
                  ])
                );
                toast.success('Exported attendance CSV');
              }}
            >
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
            <Button variant="outline" onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
              Print Register
            </Button>
          </div>
        }
      />

      {/* Live Attendance KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <StatCard label="Total Students" value={draftSummary.total} icon={UserCheck} tone="blue" />
        <StatCard label="Present" value={draftSummary.present} icon={CheckCircle2} tone="green" />
        <StatCard
          label="Absent"
          value={draftSummary.absent}
          icon={XCircle}
          tone={draftSummary.absent > 0 ? 'red' : 'green'}
        />
        <StatCard label="Late" value={draftSummary.late} icon={Clock} tone="orange" />
        <StatCard label="Leave" value={draftSummary.leave} icon={Calendar} tone="cyan" />
        <StatCard label="Attendance %" value={`${draftSummary.pct}%`} icon={CalendarCheck} tone="purple" />
      </div>

      <Tabs defaultValue="daily">
        <TabsList className="no-print">
          <TabsTrigger value="daily">Daily Fast Register</TabsTrigger>
          <TabsTrigger value="calendar">Monthly Calendar &amp; Matrix</TabsTrigger>
          <TabsTrigger value="reports">Reports &amp; Absent List</TabsTrigger>
        </TabsList>

        {/* TAB 1: DAILY FAST REGISTER */}
        <TabsContent value="daily" className="space-y-4">
          <Card className="no-print">
            <CardContent className="space-y-4 pt-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
                <div className="space-y-1">
                  <Label htmlFor="att-date">Date</Label>
                  <Input
                    id="att-date"
                    type="date"
                    value={attDate}
                    onChange={(e) => setAttDate(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="att-class">Class</Label>
                  <Select
                    id="att-class"
                    value={selectedClassId}
                    onChange={(e) => {
                      setSelectedClassId(e.target.value);
                      setSelectedSectionId('all');
                    }}
                    options={[
                      { value: 'all', label: `All Classes (${availableClasses.length})` },
                      ...availableClasses.map((c) => ({
                        value: c.id,
                        label: `${c.name} (${campuses.find((cm) => cm.id === c.campusId)?.code ?? ''})`,
                      })),
                    ]}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="att-sec">Section</Label>
                  <Select
                    id="att-sec"
                    value={selectedSectionId}
                    onChange={(e) => setSelectedSectionId(e.target.value)}
                    options={[
                      { value: 'all', label: 'All Sections' },
                      ...sections
                        .filter((s) => selectedClassId === 'all' || s.classId === selectedClassId)
                        .map((s) => ({ value: s.id, label: s.name })),
                    ]}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="att-status-filter">Status Filter</Label>
                  <Select
                    id="att-status-filter"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as 'all' | AttendanceStatus)}
                    options={[
                      { value: 'all', label: 'All Statuses' },
                      { value: 'present', label: 'Present Only' },
                      { value: 'absent', label: 'Absent Only' },
                      { value: 'late', label: 'Late Only' },
                      { value: 'leave', label: 'Leave Only' },
                    ]}
                  />
                </div>
                <div className="space-y-1 lg:col-span-2">
                  <Label htmlFor="att-search">Quick Search</Label>
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                    <Input
                      id="att-search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Student name or roll #..."
                      className="pl-9"
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setSortBy((prev) => (prev === 'roll' ? 'name' : 'roll'))}
                  >
                    <ArrowUpDown className="h-3.5 w-3.5" />
                    Sort: {sortBy === 'roll' ? 'Roll Number' : 'Student Name'}
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => handleBulkSet('present')}>
                    <CheckCheck className="h-3.5 w-3.5 text-[#16A34A]" />
                    Mark All Present
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => handleBulkSet('absent')}>
                    <UserX className="h-3.5 w-3.5 text-[#DC2626]" />
                    Mark All Absent
                  </Button>
                </div>

                <Button
                  type="button"
                  variant="primary"
                  size="default"
                  disabled={saving || scopedActiveStudents.length === 0}
                  onClick={() => void handleSaveAttendance()}
                  className="w-full sm:w-auto min-h-[44px]"
                >
                  <CalendarCheck className="h-4 w-4" />
                  {saving ? 'Saving...' : `Save Attendance (${draftSummary.total})`}
                </Button>
              </div>

              {lastSavedSummary && (
                <div className="rounded-xl border border-[#16A34A]/30 bg-[#F0FDF4] px-3.5 py-2 text-xs font-medium text-[#15803D]">
                  {lastSavedSummary}
                </div>
              )}
            </CardContent>
          </Card>

          {scopedActiveStudents.length === 0 ? (
            <EmptyState
              icon={UserCheck}
              title="No Active Students to Mark"
              description="Enroll active students in your academy or select a different class/section filter to begin marking attendance."
            />
          ) : visibleStudents.length === 0 ? (
            <EmptyState
              title="No Students Match Filters"
              description="Clear your search query or status filter to view all active students."
            />
          ) : (
            <>
              {/* Mobile-First Tap-Friendly Card List */}
              <div className="space-y-3 md:hidden no-print">
                {visibleStudents.map((stu) => {
                  const current = draftStatuses[stu.id] ?? 'present';
                  const cls = classes.find((c) => c.id === stu.classId);
                  const sec = sections.find((sc) => sc.id === stu.sectionId);
                  return (
                    <Card key={stu.id}>
                      <CardContent className="p-4 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-3 min-w-0">
                            <img
                              src={stu.photoUrl}
                              alt={`${stu.firstName} ${stu.lastName}`}
                              referrerPolicy="no-referrer"
                              className="h-10 w-10 rounded-full border border-[#E2E8F0] object-cover shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="font-semibold text-sm text-[#17233B] truncate">
                                {stu.firstName} {stu.lastName}
                              </div>
                              <div className="text-xs text-[#64748B] truncate">
                                {cls?.name ?? 'Class'} {sec ? `(${sec.name})` : ''} · {stu.admissionNo}
                              </div>
                            </div>
                          </div>
                          <span className="inline-flex h-8 min-w-[36px] items-center justify-center rounded-lg bg-[#EFF6FF] px-2 font-mono text-xs font-bold text-[#1E40AF] tabular-nums shrink-0">
                            #{stu.rollNo}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          {STATUS_BUTTONS.map((btn) => {
                            const isSelected = current === btn.value;
                            return (
                              <button
                                key={btn.value}
                                type="button"
                                onClick={() =>
                                  setDraftStatuses((prev) => ({ ...prev, [stu.id]: btn.value }))
                                }
                                className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-semibold transition-all cursor-pointer ${
                                  isSelected
                                    ? btn.activeClass
                                    : 'border-[#E2E8F0] bg-white text-[#64748B] hover:bg-[#F8FAFC]'
                                }`}
                              >
                                {btn.label}
                              </button>
                            );
                          })}
                        </div>

                        <Input
                          value={draftRemarks[stu.id] ?? ''}
                          onChange={(e) =>
                            setDraftRemarks((prev) => ({ ...prev, [stu.id]: e.target.value }))
                          }
                          placeholder="Optional remarks..."
                          className="h-10 text-xs"
                        />
                      </CardContent>
                    </Card>
                  );
                })}
                <Button
                  type="button"
                  variant="primary"
                  disabled={saving}
                  onClick={() => void handleSaveAttendance()}
                  className="w-full min-h-[48px] text-sm font-bold shadow-md"
                >
                  <CalendarCheck className="h-4 w-4" />
                  {saving ? 'Saving Attendance...' : `Save Attendance (${draftSummary.total})`}
                </Button>
              </div>

              {/* Desktop Table View */}
              <Card className="hidden md:block print-full-width">
                <CardContent className="p-0">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-20">Roll #</TableHead>
                        <TableHead>Student</TableHead>
                        <TableHead>Class / Section</TableHead>
                        <TableHead>Mark Attendance</TableHead>
                        <TableHead className="min-w-[160px]">Remarks</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {visibleStudents.map((stu) => {
                        const current = draftStatuses[stu.id] ?? 'present';
                        const cls = classes.find((c) => c.id === stu.classId);
                        const sec = sections.find((sc) => sc.id === stu.sectionId);
                        return (
                          <TableRow key={stu.id}>
                            <TableCell>
                              <span className="inline-flex h-7 min-w-[30px] items-center justify-center rounded-lg bg-[#EFF6FF] px-2 font-mono text-xs font-bold text-[#1E40AF] tabular-nums">
                                #{stu.rollNo}
                              </span>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2.5">
                                <img
                                  src={stu.photoUrl}
                                  alt={`${stu.firstName} ${stu.lastName}`}
                                  referrerPolicy="no-referrer"
                                  className="h-8 w-8 rounded-full border border-[#E2E8F0] object-cover shrink-0"
                                />
                                <div>
                                  <div className="font-semibold text-[#17233B]">
                                    {stu.firstName} {stu.lastName}
                                  </div>
                                  <div className="text-[11px] text-[#64748B]">
                                    {stu.admissionNo} · {stu.guardian.fatherPhone}
                                  </div>
                                </div>
                              </div>
                            </TableCell>
                            <TableCell className="text-xs">
                              <div className="font-medium text-[#17233B]">{cls?.name}</div>
                              <div className="text-[#64748B]">{sec?.name}</div>
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-wrap gap-1.5">
                                {STATUS_BUTTONS.map((btn) => {
                                  const isSelected = current === btn.value;
                                  return (
                                    <button
                                      key={btn.value}
                                      type="button"
                                      onClick={() =>
                                        setDraftStatuses((prev) => ({ ...prev, [stu.id]: btn.value }))
                                      }
                                      className={`min-w-[66px] min-h-[36px] rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                                        isSelected
                                          ? btn.activeClass
                                          : 'border-[#E2E8F0] bg-white text-[#64748B] hover:bg-[#F8FAFC]'
                                      }`}
                                    >
                                      {btn.label}
                                    </button>
                                  );
                                })}
                              </div>
                            </TableCell>
                            <TableCell>
                              <Input
                                value={draftRemarks[stu.id] ?? ''}
                                onChange={(e) =>
                                  setDraftRemarks((prev) => ({ ...prev, [stu.id]: e.target.value }))
                                }
                                placeholder="Optional note..."
                                className="h-8 text-xs"
                              />
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </>
          )}
        </TabsContent>

        {/* TAB 2: MONTHLY CALENDAR & REGISTER MATRIX */}
        <TabsContent value="calendar" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>{calendarMonthLabel} Attendance Calendar</CardTitle>
              <CardDescription>Click any recorded day to load that date in the daily register</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-7 gap-1.5 sm:gap-2 text-center text-xs font-semibold text-[#64748B] mb-2">
                <div>Sun</div>
                <div>Mon</div>
                <div>Tue</div>
                <div>Wed</div>
                <div>Thu</div>
                <div>Fri</div>
                <div>Sat</div>
              </div>
              <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
                {Array.from({ length: calendarLeadingBlankDays }).map((_, idx) => (
                  <div key={`blank_${idx}`} />
                ))}
                {monthCalendarDays.map((cell) => {
                  const isActive = cell.date === attDate;
                  return (
                    <button
                      key={cell.date}
                      type="button"
                      onClick={() => {
                        setAttDate(cell.date);
                        toast.info(`Loaded attendance date ${formatDate(cell.date)}`);
                      }}
                      className={`rounded-xl border p-1.5 sm:p-2.5 text-left transition-all cursor-pointer ${
                        isActive
                          ? 'border-[#2563EB] bg-[#EFF6FF] ring-2 ring-[#2563EB]/30'
                          : cell.pct !== null
                          ? 'border-[#E2E8F0] bg-white hover:border-[#2563EB]/40'
                          : 'border-[#F1F5F9] bg-[#F8FAFC] text-[#94A3B8]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono text-xs font-bold text-[#0B1736]">{cell.day}</span>
                        {cell.pct !== null && (
                          <span
                            className={`hidden sm:inline-block rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                              cell.pct >= 90
                                ? 'bg-[#DCFCE7] text-[#15803D]'
                                : cell.pct >= 75
                                ? 'bg-[#FEF3C7] text-[#B45309]'
                                : 'bg-[#FEE2E2] text-[#B91C1C]'
                            }`}
                          >
                            {cell.pct}%
                          </span>
                        )}
                      </div>
                      <div className="mt-1 text-[10px] text-[#64748B] truncate">
                        {cell.pct !== null ? `${cell.present}/${cell.total} P` : '—'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Monthly Attendance Matrix ({scopedActiveStudents.length} Students)</CardTitle>
              <CardDescription>P = Present · A = Absent · L = Late · V = Leave</CardDescription>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              {scopedActiveStudents.length === 0 || recordedDates.length === 0 ? (
                <div className="px-6 py-10 text-center text-xs text-[#64748B]">
                  {scopedActiveStudents.length === 0
                    ? 'Enroll active students to view the monthly attendance matrix.'
                    : 'No attendance has been saved yet. Mark and save daily attendance to populate the matrix.'}
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Roll #</TableHead>
                      <TableHead>Student</TableHead>
                      {recordedDates.map((d) => (
                        <TableHead key={d} className="font-mono text-xs text-center">
                          {d.slice(8)}
                        </TableHead>
                      ))}
                      <TableHead className="text-right">Rate %</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {scopedActiveStudents.map((stu) => {
                      const recs = recordedDates.map(
                        (d) =>
                          studentAttendance.find((a) => a.date === d && a.studentId === stu.id)
                            ?.status ?? '—'
                      );
                      const validRecs = recs.filter((r) => r !== '—');
                      const present = validRecs.filter((r) => r === 'present' || r === 'late').length;
                      const pct =
                        validRecs.length > 0 ? Math.round((present / validRecs.length) * 100) : 100;
                      return (
                        <TableRow key={stu.id}>
                          <TableCell className="font-mono text-xs font-bold">#{stu.rollNo}</TableCell>
                          <TableCell className="font-medium whitespace-nowrap">
                            {stu.firstName} {stu.lastName}
                          </TableCell>
                          {recs.map((r, idx) => (
                            <TableCell key={idx} className="text-center font-mono text-xs uppercase">
                              <span
                                className={
                                  r === 'present'
                                    ? 'text-[#16A34A] font-bold'
                                    : r === 'absent'
                                    ? 'text-[#DC2626] font-bold'
                                    : r === 'late'
                                    ? 'text-[#D97706] font-bold'
                                    : r === 'leave'
                                    ? 'text-[#2563EB] font-bold'
                                    : 'text-[#CBD5E1]'
                                }
                              >
                                {r === 'leave' ? 'V' : r[0]}
                              </span>
                            </TableCell>
                          ))}
                          <TableCell className="text-right font-mono font-bold tabular-nums">
                            {pct}%
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 3: REPORTS & ABSENT LIST */}
        <TabsContent value="reports" className="space-y-4">
          <Card className="no-print">
            <CardContent className="flex flex-wrap items-end justify-between gap-4 pt-5">
              <div className="flex flex-wrap items-end gap-3">
                <div className="space-y-1">
                  <Label>From Date</Label>
                  <Input
                    type="date"
                    value={rangeStart}
                    onChange={(e) => setRangeStart(e.target.value)}
                    className="w-40"
                  />
                </div>
                <div className="space-y-1">
                  <Label>To Date</Label>
                  <Input
                    type="date"
                    value={rangeEnd}
                    onChange={(e) => setRangeEnd(e.target.value)}
                    className="w-40"
                  />
                </div>
              </div>
              <Button
                variant="outline"
                onClick={() => {
                  exportToCsv(
                    `absent_students_${attDate}`,
                    ['Roll No', 'Student Name', 'Class', 'Father Name', 'Father Phone'],
                    absentStudentsForSelectedDate.map((s) => [
                      s.rollNo,
                      `${s.firstName} ${s.lastName}`,
                      classes.find((c) => c.id === s.classId)?.name ?? '',
                      s.guardian.fatherName,
                      s.guardian.fatherPhone,
                    ])
                  );
                  toast.success('Exported Absent Students contact sheet');
                }}
              >
                <Download className="h-4 w-4" />
                Export Absent List CSV
              </Button>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <ChartCard
              title="Class-Wise Attendance Rate (%)"
              description={`Date range: ${formatDate(rangeStart)} to ${formatDate(rangeEnd)}`}
            >
              {classAnalytics.length === 0 || rangeAttendance.length === 0 ? (
                <div className="flex h-64 flex-col items-center justify-center text-center text-xs text-[#64748B]">
                  <p className="font-medium text-[#25205B]">No attendance data in this date range</p>
                  <p className="mt-1">Mark attendance or widen your date range to compare classes.</p>
                </div>
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={classAnalytics}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748B' }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748B' }} />
                      <Tooltip contentStyle={{ borderRadius: 12, borderColor: '#E2E8F0', fontSize: 12 }} />
                      <Bar dataKey="rate" name="Attendance %" fill="#16A34A" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </ChartCard>

            <Card>
              <CardHeader>
                <CardTitle>
                  Absent Students on {formatDate(attDate)} ({absentStudentsForSelectedDate.length})
                </CardTitle>
                <CardDescription>Parent contact numbers for immediate follow-up</CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Roll #</TableHead>
                      <TableHead>Student</TableHead>
                      <TableHead>Class</TableHead>
                      <TableHead>Guardian Phone</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {absentStudentsForSelectedDate.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={4} className="py-6 text-center text-xs text-[#64748B]">
                          No students marked absent on {formatDate(attDate)}.
                        </TableCell>
                      </TableRow>
                    ) : (
                      absentStudentsForSelectedDate.map((stu) => (
                        <TableRow key={stu.id}>
                          <TableCell className="font-mono text-xs font-bold">#{stu.rollNo}</TableCell>
                          <TableCell>
                            <div className="font-medium text-sm">
                              {stu.firstName} {stu.lastName}
                            </div>
                            <div className="text-[11px] text-[#64748B]">
                              S/O {stu.guardian.fatherName}
                            </div>
                          </TableCell>
                          <TableCell className="text-xs">
                            {classes.find((c) => c.id === stu.classId)?.name}
                          </TableCell>
                          <TableCell className="font-mono text-xs text-[#DC2626]">
                            <span className="inline-flex items-center gap-1">
                              <Phone className="h-3 w-3" />
                              {stu.guardian.fatherPhone}
                            </span>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
