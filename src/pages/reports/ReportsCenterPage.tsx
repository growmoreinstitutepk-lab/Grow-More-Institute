import * as React from 'react';
import {
  BarChart3,
  CheckSquare,
  Download,
  FileSpreadsheet,
  MessageSquareWarning,
  Printer,
  Search,
  Users,
  Wallet,
} from 'lucide-react';
import { useErpStore } from '@/store/useErpStore';
import { calculateStudentLedgerSummary } from '@/lib/accounting';
import { getMonthStartIso, getTodayIso } from '@/lib/dateUtils';
import { getFixedClassOrder } from '@/data/fixedClasses';
import { exportToCsv, generateTableReportPdf } from '@/lib/exportUtils';
import { formatCurrency, formatDate } from '@/lib/utils';
import { PageHeader } from '@/components/shared/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';

type ReportGroup = 'students' | 'attendance' | 'fees' | 'complaints';

const REPORT_GROUPS: {
  id: ReportGroup;
  title: string;
  description: string;
  icon: typeof Users;
  subOptions: { value: string; label: string }[];
}[] = [
  {
    id: 'students',
    title: 'Student Reports',
    description: 'Active roster, archived/inactive students, and guardian directory',
    icon: Users,
    subOptions: [
      { value: 'active', label: 'Active Students Roster' },
      { value: 'all', label: 'All Students (Active + Inactive)' },
      { value: 'inactive', label: 'Inactive / Archived Students' },
    ],
  },
  {
    id: 'attendance',
    title: 'Attendance Reports',
    description: 'Date-range attendance percentages and daily absent students list',
    icon: CheckSquare,
    subOptions: [
      { value: 'summary', label: 'Attendance % Summary' },
      { value: 'absent', label: 'Absent Students Contact Sheet' },
    ],
  },
  {
    id: 'fees',
    title: 'Fee Reports',
    description: 'Paid/Unpaid/Partial fee status, today collections, and payment methods',
    icon: Wallet,
    subOptions: [
      { value: 'ledger', label: 'Student Fee Status Ledger' },
      { value: 'unpaid', label: 'Unpaid & Partial Balance List' },
      { value: 'receipts', label: 'Fee Receipts & Payment Methods' },
    ],
  },
  {
    id: 'complaints',
    title: 'Complaint Reports',
    description: 'Pending, In Progress, and Resolved student complaints',
    icon: MessageSquareWarning,
    subOptions: [
      { value: 'all', label: 'All Complaints' },
      { value: 'pending', label: 'Pending & In Progress Complaints' },
      { value: 'resolved', label: 'Resolved Complaints' },
    ],
  },
];

export function ReportsCenterPage() {
  const campuses = useErpStore((s) => s.campuses);
  const classes = useErpStore((s) => s.classes);
  const sections = useErpStore((s) => s.sections);
  const students = useErpStore((s) => s.students);
  const feeLedger = useErpStore((s) => s.feeLedger);
  const studentAttendance = useErpStore((s) => s.studentAttendance);
  const disciplineRecords = useErpStore((s) => s.disciplineRecords);
  const settings = useErpStore((s) => s.settings);

  const [group, setGroup] = React.useState<ReportGroup>('students');
  const [subReport, setSubReport] = React.useState('active');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [campusFilter, setCampusFilter] = React.useState('all');
  const [classFilter, setClassFilter] = React.useState('all');
  const [dateFrom, setDateFrom] = React.useState(() => getMonthStartIso());
  const [dateTo, setDateTo] = React.useState(() => getTodayIso());

  const activeGroupMeta = REPORT_GROUPS.find((g) => g.id === group)!;

  const handleSelectGroup = (next: ReportGroup) => {
    setGroup(next);
    const firstSub = REPORT_GROUPS.find((g) => g.id === next)?.subOptions[0]?.value ?? 'all';
    setSubReport(firstSub);
  };

  const scopedStudents = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter((s) => {
      if (campusFilter !== 'all' && s.campusId !== campusFilter) return false;
      if (classFilter !== 'all' && s.classId !== classFilter) return false;
      if (q) {
        const hit =
          `${s.firstName} ${s.lastName}`.toLowerCase().includes(q) ||
          s.admissionNo.toLowerCase().includes(q) ||
          String(s.rollNo) === q ||
          s.guardian.fatherName.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [students, campusFilter, classFilter, searchQuery]);

  const reportData = React.useMemo((): { headers: string[]; rows: (string | number)[][] } => {
    if (group === 'students') {
      const list = scopedStudents.filter((s) => {
        if (subReport === 'active') return s.status === 'active';
        if (subReport === 'inactive') return s.status !== 'active';
        return true;
      });
      return {
        headers: ['Roll #', 'Adm No', 'Student Name', 'Father Name', 'Class', 'Section', 'Phone', 'Status'],
        rows: list.map((s) => [
          s.rollNo,
          s.admissionNo,
          `${s.firstName} ${s.lastName}`,
          s.guardian.fatherName,
          classes.find((c) => c.id === s.classId)?.name ?? '',
          sections.find((sec) => sec.id === s.sectionId)?.name ?? '',
          s.guardian.guardianPhone,
          s.status.toUpperCase(),
        ]),
      };
    }

    if (group === 'attendance') {
      if (subReport === 'absent') {
        const stuIds = new Set(scopedStudents.map((s) => s.id));
        const absents = studentAttendance.filter(
          (a) =>
            stuIds.has(a.studentId) &&
            a.status === 'absent' &&
            a.date >= dateFrom &&
            a.date <= dateTo
        );
        return {
          headers: ['Date', 'Roll #', 'Student', 'Class', 'Father Name', 'Parent Phone', 'Remarks'],
          rows: absents.map((a) => {
            const s = students.find((st) => st.id === a.studentId);
            return [
              formatDate(a.date),
              s?.rollNo ?? '—',
              s ? `${s.firstName} ${s.lastName}` : a.studentId,
              classes.find((c) => c.id === a.classId)?.name ?? '',
              s?.guardian.fatherName ?? '—',
              s?.guardian.guardianPhone ?? '—',
              a.remarks ?? '—',
            ];
          }),
        };
      }
      return {
        headers: ['Roll #', 'Adm No', 'Student', 'Class', 'Days', 'Present/Late', 'Absent', 'Leave', 'Rate %'],
        rows: scopedStudents
          .filter((s) => s.status === 'active')
          .map((s) => {
            const recs = studentAttendance.filter(
              (a) => a.studentId === s.id && a.date >= dateFrom && a.date <= dateTo
            );
            const present = recs.filter((r) => r.status === 'present' || r.status === 'late').length;
            const absent = recs.filter((r) => r.status === 'absent').length;
            const leave = recs.filter((r) => r.status === 'leave').length;
            const pct = recs.length > 0 ? Math.round((present / recs.length) * 100) : 100;
            return [
              s.rollNo,
              s.admissionNo,
              `${s.firstName} ${s.lastName}`,
              classes.find((c) => c.id === s.classId)?.name ?? '',
              recs.length,
              present,
              absent,
              leave,
              `${pct}%`,
            ];
          }),
      };
    }

    if (group === 'fees') {
      if (subReport === 'receipts') {
        const stuIds = new Set(scopedStudents.map((s) => s.id));
        const payments = feeLedger.filter(
          (e) =>
            e.type === 'payment' &&
            !e.isReversed &&
            stuIds.has(e.studentId) &&
            e.date >= dateFrom &&
            e.date <= dateTo
        );
        return {
          headers: ['Receipt #', 'Date', 'Student', 'Class', 'Method', 'Txn Ref', 'Collector', 'Amount'],
          rows: payments.map((e) => {
            const st = students.find((s) => s.id === e.studentId);
            return [
              e.receiptNo ?? '—',
              formatDate(e.date),
              st ? `${st.firstName} ${st.lastName}` : e.studentId,
              classes.find((c) => c.id === st?.classId)?.name ?? '',
              e.paymentMethod === 'Cash / In Hand' ? 'Cash' : (e.paymentMethod ?? 'Cash'),
              e.transactionRef ?? '—',
              e.collectedBy ?? '—',
              formatCurrency(e.amount, settings.currencySymbol),
            ];
          }),
        };
      }

      const list = scopedStudents
        .filter((s) => s.status === 'active')
        .map((s) => ({
          student: s,
          sum: calculateStudentLedgerSummary(
            feeLedger.filter((e) => e.studentId === s.id),
            s.advanceBalance
          ),
        }))
        .filter((item) => (subReport === 'unpaid' ? item.sum.remainingBalance > 0 : true));

      return {
        headers: ['Roll #', 'Student', 'Class', 'Monthly Fee', 'Prev Dues', 'Discount', 'Paid', 'Balance', 'Status'],
        rows: list.map(({ student: s, sum }) => [
          s.rollNo,
          `${s.firstName} ${s.lastName}`,
          classes.find((c) => c.id === s.classId)?.name ?? '',
          formatCurrency(sum.currentMonthBilled, settings.currencySymbol),
          formatCurrency(sum.previousOutstanding, settings.currencySymbol),
          formatCurrency(sum.discountsTotal + sum.waiversTotal, settings.currencySymbol),
          formatCurrency(sum.netCashCollected, settings.currencySymbol),
          formatCurrency(sum.remainingBalance, settings.currencySymbol),
          sum.displayFeeStatus,
        ]),
      };
    }

    // complaints
    const stuIds = new Set(scopedStudents.map((s) => s.id));
    const q = searchQuery.trim().toLowerCase();
    const list = disciplineRecords.filter((rec) => {
      if (!stuIds.has(rec.studentId)) return false;
      if (rec.date < dateFrom || rec.date > dateTo) return false;
      const isResolved = rec.status === 'resolved' || rec.status === 'recognized';
      if (subReport === 'pending' && isResolved) return false;
      if (subReport === 'resolved' && !isResolved) return false;
      if (q) {
        const st = students.find((s) => s.id === rec.studentId);
        const hit =
          rec.title.toLowerCase().includes(q) ||
          (st ? `${st.firstName} ${st.lastName}`.toLowerCase().includes(q) : false);
        if (!hit) return false;
      }
      return true;
    });

    return {
      headers: ['Date', 'Student', 'Class', 'Category', 'Priority', 'Title', 'Status', 'Recorded By'],
      rows: list.map((rec) => {
        const st = students.find((s) => s.id === rec.studentId);
        return [
          formatDate(rec.date),
          st ? `${st.firstName} ${st.lastName}` : rec.studentId,
          classes.find((c) => c.id === st?.classId)?.name ?? '',
          rec.complaintCategory ?? rec.type,
          (rec.priority ?? 'medium').toUpperCase(),
          rec.title,
          rec.status.replace('_', ' ').toUpperCase(),
          rec.recordedBy,
        ];
      }),
    };
  }, [
    group,
    subReport,
    scopedStudents,
    classes,
    sections,
    studentAttendance,
    dateFrom,
    dateTo,
    students,
    feeLedger,
    disciplineRecords,
    searchQuery,
    settings.currencySymbol,
  ]);

  return (
    <div className="space-y-3.5 sm:space-y-4">
      <PageHeader
        title="Reports Center"
        description="Generate Student, Attendance, Fee, and Complaint reports with date-range filtering, print view, PDF, and CSV export."
        breadcrumbs={[
          { label: settings.academyName?.trim() || 'Growmore Academy' },
          { label: 'Reports' },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                exportToCsv(`growmore_${group}_${subReport}`, reportData.headers, reportData.rows);
                toast.success('Exported CSV report');
              }}
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                generateTableReportPdf({
                  title: `${activeGroupMeta.title}`,
                  subtitle: `${activeGroupMeta.description} (${dateFrom} to ${dateTo})`,
                  academyName: settings.academyName,
                  headers: reportData.headers,
                  rows: reportData.rows,
                  filename: `Growmore_${group}_Report.pdf`,
                });
                toast.success('Downloaded PDF report');
              }}
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              PDF
            </Button>
            <Button size="sm" variant="primary" onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" />
              Print
            </Button>
          </div>
        }
      />

      {/* 4 Colorful Report Category Cards */}
      <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4 no-print">
        {REPORT_GROUPS.map((item) => {
          const Icon = item.icon;
          const active = group === item.id;
          const themeMap: Record<
            ReportGroup,
            { active: string; idle: string; iconWrapActive: string; iconWrapIdle: string; subActive: string }
          > = {
            students: {
              active: 'border-[#0284C7] bg-gradient-to-br from-[#0284C7] to-[#0EA5E9] text-white shadow-sm',
              idle: 'border-[#BAE6FD]/70 bg-gradient-to-br from-white to-[#F0F9FF]/70 text-[#0F172A] hover:border-[#0EA5E9]/60',
              iconWrapActive: 'bg-white/20 text-white',
              iconWrapIdle: 'bg-[#E0F2FE] text-[#0284C7]',
              subActive: 'text-[#E0F2FE]',
            },
            attendance: {
              active: 'border-[#059669] bg-gradient-to-br from-[#059669] to-[#10B981] text-white shadow-sm',
              idle: 'border-[#A7F3D0]/70 bg-gradient-to-br from-white to-[#ECFDF5]/70 text-[#0F172A] hover:border-[#10B981]/60',
              iconWrapActive: 'bg-white/20 text-white',
              iconWrapIdle: 'bg-[#D1FAE5] text-[#059669]',
              subActive: 'text-[#D1FAE5]',
            },
            fees: {
              active: 'border-[#4338CA] bg-gradient-to-br from-[#4338CA] to-[#6366F1] text-white shadow-sm',
              idle: 'border-[#C7D2FE]/70 bg-gradient-to-br from-white to-[#EEF2FF]/70 text-[#0F172A] hover:border-[#4F46E5]/60',
              iconWrapActive: 'bg-white/20 text-white',
              iconWrapIdle: 'bg-[#E0E7FF] text-[#4F46E5]',
              subActive: 'text-[#E0E7FF]',
            },
            complaints: {
              active: 'border-[#EA580C] bg-gradient-to-br from-[#EA580C] to-[#F97316] text-white shadow-sm',
              idle: 'border-[#FED7AA]/70 bg-gradient-to-br from-white to-[#FFF7ED]/70 text-[#0F172A] hover:border-[#F97316]/60',
              iconWrapActive: 'bg-white/20 text-white',
              iconWrapIdle: 'bg-[#FFEDD5] text-[#EA580C]',
              subActive: 'text-[#FFEDD5]',
            },
          };
          const t = themeMap[item.id];
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectGroup(item.id)}
              className={`rounded-xl border p-3 text-left transition-all cursor-pointer ${
                active ? t.active : t.idle
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="font-display text-xs sm:text-sm font-bold truncate">{item.title}</span>
                <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${active ? t.iconWrapActive : t.iconWrapIdle}`}>
                  <Icon className="h-3.5 w-3.5" />
                </span>
              </div>
              <p className={`mt-1 text-[11px] line-clamp-2 ${active ? t.subActive : 'text-[#64748B]'}`}>
                {item.description}
              </p>
            </button>
          );
        })}
      </div>

      {/* Filter Bar */}
      <Card className="no-print">
        <CardContent className="grid grid-cols-2 gap-2 p-2.5 sm:p-3.5 sm:grid-cols-6">
          <div className="space-y-1 col-span-2">
            <Label>Report View</Label>
            <Select
              value={subReport}
              onChange={(e) => setSubReport(e.target.value)}
              options={activeGroupMeta.subOptions}
            />
          </div>
          <div className="space-y-1">
            <Label>Search</Label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Name / Roll #"
                className="pl-8"
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label>Class</Label>
            <Select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              options={[
                { value: 'all', label: 'All Classes' },
                ...[...classes]
                  .filter((c) => campusFilter === 'all' || c.campusId === campusFilter)
                  .sort((a, b) => getFixedClassOrder(a.id) - getFixedClassOrder(b.id))
                  .map((c) => ({ value: c.id, label: c.name })),
              ]}
            />
          </div>
          <div className="space-y-1">
            <Label>From</Label>
            <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>To</Label>
            <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
          </div>
          {campuses.length > 1 && (
            <div className="space-y-1 sm:col-span-2">
              <Label>Campus</Label>
              <Select
                value={campusFilter}
                onChange={(e) => setCampusFilter(e.target.value)}
                options={[
                  { value: 'all', label: 'All Campuses' },
                  ...campuses.map((c) => ({ value: c.id, label: c.name })),
                ]}
              />
            </div>
          )}
        </CardContent>
      </Card>

      {/* Preview Table */}
      <Card className="print-full-width">
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle>{activeGroupMeta.title}</CardTitle>
            <CardDescription>
              {settings.academyName} · {activeGroupMeta.subOptions.find((s) => s.value === subReport)?.label} ·{' '}
              {reportData.rows.length} rows
            </CardDescription>
          </div>
          <BarChart3 className="h-5 w-5 text-[#2563EB] no-print" />
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                {reportData.headers.map((h) => (
                  <TableHead key={h}>{h}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {reportData.rows.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={reportData.headers.length}
                    className="py-10 text-center text-xs text-[#64748B]"
                  >
                    No records match the current report filters.
                  </TableCell>
                </TableRow>
              ) : (
                reportData.rows.map((row, rIdx) => (
                  <TableRow key={rIdx}>
                    {row.map((cell, cIdx) => (
                      <TableCell key={cIdx} className="font-mono text-xs tabular-nums">
                        {cell}
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
