import * as React from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import {
  Download,
  Eye,
  LayoutGrid,
  List,
  Pencil,
  Phone,
  Plus,
  Printer,
  Receipt,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import { useErpStore } from '@/store/useErpStore';
import type { Student, StudentStatus } from '@/types/erp';
import { calculateStudentLedgerSummary } from '@/lib/accounting';
import { exportToCsv } from '@/lib/exportUtils';
import { getCurrentMonthIso, getMonthLabel } from '@/lib/dateUtils';
import { getFixedClassOrder } from '@/data/fixedClasses';
import { getEffectiveAssignedClassIds, isAdminRole } from '@/lib/permissions';
import { formatCurrency } from '@/lib/utils';
import { PageHeader } from '@/components/shared/PageHeader';
import { DataTable } from '@/components/shared/DataTable';
import { EmptyState } from '@/components/shared/EmptyState';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { ConfirmationDialog } from '@/components/shared/ConfirmationDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { toast } from 'sonner';

export function StudentsDirectoryPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const session = useErpStore((s) => s.session);
  const userRecord = useErpStore((s) => s.userRecord);
  const selectedCampusId = useErpStore((s) => s.selectedCampusId);
  const classes = useErpStore((s) => s.classes);
  const sections = useErpStore((s) => s.sections);
  const staff = useErpStore((s) => s.staff);
  const students = useErpStore((s) => s.students);
  const feeLedger = useErpStore((s) => s.feeLedger);
  const studentAttendance = useErpStore((s) => s.studentAttendance);
  const settings = useErpStore((s) => s.settings);

  const openAddStudentModal = useErpStore((s) => s.openAddStudentModal);
  const openEditStudentModal = useErpStore((s) => s.openEditStudentModal);
  const deleteStudent = useErpStore((s) => s.deleteStudent);

  const adminMode = isAdminRole(session.role);
  const perms = settings.teacherPermissions;
  const canAdd = adminMode || perms.canAddStudent;
  const canEdit = adminMode || perms.canEditStudent;
  const canViewFees = adminMode || perms.canViewFees;
  const canReceiveFee = adminMode || perms.canReceiveFee;

  const assignedClassIds = React.useMemo(
    () => new Set(getEffectiveAssignedClassIds(userRecord, staff, classes)),
    [userRecord, staff, classes]
  );

  // View toggle & shared persistent filters across Grid / List view
  const [viewMode, setViewMode] = React.useState<'grid' | 'list'>('grid');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [classFilter, setClassFilter] = React.useState('all');
  const [statusFilter, setStatusFilter] = React.useState<'all' | StudentStatus>('all');
  const [feeFilter, setFeeFilter] = React.useState<string>('all');
  const [sortBy, setSortBy] = React.useState<'roll' | 'name' | 'balance'>('roll');
  const [deleteTarget, setDeleteTarget] = React.useState<Student | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  const currentMonthLabel = getMonthLabel(getCurrentMonthIso());

  const availableClasses = React.useMemo(() => {
    return classes
      .filter((c) => adminMode || assignedClassIds.has(c.id))
      .sort((a, b) => getFixedClassOrder(a.id) - getFixedClassOrder(b.id));
  }, [classes, adminMode, assignedClassIds]);

  React.useEffect(() => {
    if (searchParams.get('action') === 'add' && canAdd) {
      openAddStudentModal();
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, canAdd, openAddStudentModal, setSearchParams]);

  // Precompute student metrics for Grid & List views
  const enrichedStudents = React.useMemo(() => {
    return students
      .filter((s) => {
        if (!adminMode && !assignedClassIds.has(s.classId)) return false;
        if (selectedCampusId !== 'all' && s.campusId !== selectedCampusId) return false;
        if (classFilter !== 'all' && s.classId !== classFilter) return false;
        if (statusFilter !== 'all' && s.status !== statusFilter) return false;
        return true;
      })
      .map((s) => {
        const cls = classes.find((c) => c.id === s.classId);
        const sec = sections.find((sc) => sc.id === s.sectionId);
        const summary = calculateStudentLedgerSummary(
          feeLedger.filter((e) => e.studentId === s.id),
          s.advanceBalance
        );
        const attRecs = studentAttendance.filter((a) => a.studentId === s.id);
        const attPresent = attRecs.filter(
          (a) => a.status === 'present' || a.status === 'late'
        ).length;
        const attRate =
          attRecs.length > 0 ? Math.round((attPresent / attRecs.length) * 100) : 100;
        const monthlyFee = s.monthlyFeeOverride ?? cls?.monthlyFee ?? settings.defaultMonthlyFee;
        return {
          student: s,
          className: cls?.name ?? '—',
          sectionName: sec?.name ?? '—',
          summary,
          attRate,
          monthlyFee,
        };
      })
      .filter((item) => {
        if (feeFilter !== 'all' && item.summary.displayFeeStatus !== feeFilter) return false;
        const q = searchQuery.trim().toLowerCase();
        if (!q) return true;
        const s = item.student;
        return (
          `${s.firstName} ${s.lastName}`.toLowerCase().includes(q) ||
          s.admissionNo.toLowerCase().includes(q) ||
          s.guardian.fatherName.toLowerCase().includes(q) ||
          s.guardian.guardianPhone.toLowerCase().includes(q) ||
          item.className.toLowerCase().includes(q) ||
          String(s.rollNo) === q
        );
      })
      .sort((a, b) => {
        if (sortBy === 'name') {
          return `${a.student.firstName} ${a.student.lastName}`.localeCompare(
            `${b.student.firstName} ${b.student.lastName}`
          );
        }
        if (sortBy === 'balance') {
          return b.summary.remainingBalance - a.summary.remainingBalance;
        }
        const classDiff = getFixedClassOrder(a.student.classId) - getFixedClassOrder(b.student.classId);
        if (classDiff !== 0) return classDiff;
        return a.student.rollNo - b.student.rollNo;
      });
  }, [
    students,
    adminMode,
    assignedClassIds,
    selectedCampusId,
    classFilter,
    statusFilter,
    feeFilter,
    searchQuery,
    sortBy,
    classes,
    sections,
    feeLedger,
    studentAttendance,
    settings.defaultMonthlyFee,
  ]);

  const handleExportCsv = () => {
    exportToCsv(
      'growmore_students_directory',
      [
        'Admission No',
        'Roll No',
        'Student Name',
        'Father Name',
        'Class',
        'Section',
        'Phone',
        'Monthly Fee',
        'Attendance %',
        'Fee Status',
        'Fee Balance',
        'Status',
      ],
      enrichedStudents.map(({ student: s, className, sectionName, summary, attRate, monthlyFee }) => [
        s.admissionNo,
        s.rollNo,
        `${s.firstName} ${s.lastName}`,
        s.guardian.fatherName,
        className,
        sectionName,
        s.guardian.guardianPhone,
        monthlyFee,
        `${attRate}%`,
        summary.displayFeeStatus,
        summary.remainingBalance,
        s.status,
      ])
    );
    toast.success(`Exported ${enrichedStudents.length} students to CSV`);
  };

  type EnrichedRow = (typeof enrichedStudents)[number];

  const columns: ColumnDef<EnrichedRow, unknown>[] = [
    {
      id: 'rollNo',
      header: 'Roll #',
      accessorFn: (r) => r.student.rollNo,
      cell: ({ row }) => (
        <div>
          <span className="inline-flex h-7 min-w-[28px] items-center justify-center rounded-lg bg-[#E0F2FE] px-2 font-mono text-xs font-bold text-[#0369A1] tabular-nums">
            #{row.original.student.rollNo}
          </span>
          <div className="mt-0.5 font-mono text-[10px] text-[#64748B]">
            {row.original.student.admissionNo}
          </div>
        </div>
      ),
    },
    {
      id: 'studentName',
      header: 'Student & Father',
      accessorFn: (r) => `${r.student.firstName} ${r.student.lastName}`,
      cell: ({ row }) => {
        const s = row.original.student;
        return (
          <div className="flex items-center gap-2.5">
            <img
              src={s.photoUrl}
              alt={`${s.firstName} ${s.lastName}`}
              referrerPolicy="no-referrer"
              className="h-9 w-9 rounded-full border border-[#E2E8F0] object-cover shrink-0"
            />
            <div className="min-w-0">
              <div className="font-semibold text-[#17233B] truncate">
                {s.firstName} {s.lastName}
              </div>
              <div className="text-xs text-[#64748B] truncate">
                S/O · D/O {s.guardian.fatherName} · {s.guardian.guardianPhone}
              </div>
            </div>
          </div>
        );
      },
    },
    {
      id: 'classSection',
      header: 'Class & Section',
      accessorFn: (r) => r.className,
      cell: ({ row }) => (
        <div className="text-xs">
          <div className="font-semibold text-[#17233B]">{row.original.className}</div>
          <div className="text-[#64748B]">{row.original.sectionName}</div>
        </div>
      ),
    },
    {
      id: 'attendance',
      header: 'Attendance',
      accessorFn: (r) => r.attRate,
      cell: ({ row }) => (
        <span
          className={`font-mono text-xs font-bold tabular-nums ${
            row.original.attRate >= 85
              ? 'text-[#16A34A]'
              : row.original.attRate >= 70
              ? 'text-[#D97706]'
              : 'text-[#DC2626]'
          }`}
        >
          {row.original.attRate}%
        </span>
      ),
    },
    ...(canViewFees
      ? ([
          {
            id: 'feeStatus',
            header: 'Fee Status',
            accessorFn: (r: EnrichedRow) => r.summary.remainingBalance,
            cell: ({ row }: { row: { original: EnrichedRow } }) => {
              const { summary, monthlyFee } = row.original;
              return (
                <div className="space-y-0.5">
                  <StatusBadge label={summary.displayFeeStatus} />
                  <div className="font-mono text-[11px] text-[#64748B] tabular-nums">
                    {summary.remainingBalance > 0
                      ? `Due: ${formatCurrency(summary.remainingBalance, settings.currencySymbol)}`
                      : `Fee: ${formatCurrency(monthlyFee, settings.currencySymbol)}`}
                  </div>
                </div>
              );
            },
          },
        ] as ColumnDef<EnrichedRow, unknown>[])
      : []),
    {
      id: 'status',
      header: 'Status',
      accessorFn: (r) => r.student.status,
      cell: ({ row }) => <StatusBadge label={row.original.student.status} />,
    },
    {
      id: 'actions',
      header: 'Actions',
      enableSorting: false,
      cell: ({ row }) => {
        const s = row.original.student;
        return (
          <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
            <Button
              size="icon"
              variant="ghost"
              title="Open Profile"
              onClick={() => navigate(`/students/${s.id}`)}
            >
              <Eye className="h-4 w-4 text-[#2563EB]" />
            </Button>
            {canEdit && (
              <Button
                size="icon"
                variant="ghost"
                title="Edit Student"
                onClick={() => openEditStudentModal(s)}
              >
                <Pencil className="h-4 w-4" />
              </Button>
            )}
            {canReceiveFee && (
              <Button
                size="icon"
                variant="ghost"
                title="Receive Fee"
                onClick={() => navigate(`/cash-desk?studentId=${s.id}`)}
              >
                <Receipt className="h-4 w-4 text-[#16A34A]" />
              </Button>
            )}
            {adminMode && (
              <Button
                size="icon"
                variant="ghost"
                title="Delete Student"
                onClick={() => setDeleteTarget(s)}
              >
                <Trash2 className="h-4 w-4 text-[#DC2626]" />
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await deleteStudent(deleteTarget.id);
      toast.success(`Deleted ${deleteTarget.firstName} ${deleteTarget.lastName}`);
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete student.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-3.5 sm:space-y-4">
      <PageHeader
        title="Students Directory"
        description={
          adminMode
            ? `Manage all ${enrichedStudents.length} enrolled students across Grid & List views.`
            : `Showing ${enrichedStudents.length} students assigned to your classes.`
        }
        breadcrumbs={[{ label: adminMode ? 'Super Admin' : 'Teacher Portal' }, { label: 'Students' }]}
        actions={
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {/* Grid / List View Switcher */}
            <div className="inline-flex rounded-lg border border-[#C7D2FE]/70 bg-[#EEF2FF]/50 p-0.5 no-print">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-gradient-to-r from-[#4F46E5] to-[#0EA5E9] text-white shadow-xs'
                    : 'text-[#475569] hover:text-[#1E1B4B]'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Grid
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer ${
                  viewMode === 'list'
                    ? 'bg-gradient-to-r from-[#4F46E5] to-[#0EA5E9] text-white shadow-xs'
                    : 'text-[#475569] hover:text-[#1E1B4B]'
                }`}
              >
                <List className="h-3.5 w-3.5" />
                List
              </button>
            </div>

            <Button size="sm" variant="outline" onClick={handleExportCsv}>
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Export CSV</span>
              <span className="sm:hidden">CSV</span>
            </Button>
            <Button size="sm" variant="outline" onClick={() => window.print()} className="hidden sm:inline-flex">
              <Printer className="h-3.5 w-3.5" />
              Print
            </Button>
            {canAdd && (
              <Button size="sm" variant="primary" onClick={openAddStudentModal}>
                <Plus className="h-3.5 w-3.5" />
                Add Student
              </Button>
            )}
          </div>
        }
      />

      {/* Shared Search + Filter + Sort Bar */}
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-2.5 rounded-xl border border-[#E0E7FF] bg-white p-2.5 sm:p-3 shadow-[0_2px_10px_rgba(79,70,229,0.04)] no-print">
        <div className="relative col-span-2 sm:flex-1 sm:min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search name, father name, roll #, class..."
            className="pl-9"
          />
        </div>
        <div className="w-full sm:w-40">
          <Select
            aria-label="Filter Class"
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            options={[
              { value: 'all', label: 'All Classes' },
              ...availableClasses.map((c) => ({
                value: c.id,
                label: c.name,
              })),
            ]}
          />
        </div>
        {canViewFees && (
          <div className="w-full sm:w-36">
            <Select
              aria-label="Filter Fee Status"
              value={feeFilter}
              onChange={(e) => setFeeFilter(e.target.value)}
              options={[
                { value: 'all', label: 'All Fee States' },
                { value: 'Paid', label: 'Paid' },
                { value: 'Partial Paid', label: 'Partial Paid' },
                { value: 'Unpaid', label: 'Unpaid' },
                { value: 'Advance Payment', label: 'Advance Payment' },
              ]}
            />
          </div>
        )}
        <div className="w-full sm:w-32">
          <Select
            aria-label="Filter Status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | StudentStatus)}
            options={[
              { value: 'all', label: 'All Status' },
              { value: 'active', label: 'Active' },
              { value: 'inactive', label: 'Inactive' },
              { value: 'archived', label: 'Archived' },
            ]}
          />
        </div>
        <div className="w-full sm:w-36">
          <Select
            aria-label="Sort By"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'roll' | 'name' | 'balance')}
            options={[
              { value: 'roll', label: 'Sort: Roll #' },
              { value: 'name', label: 'Sort: Name' },
              ...(canViewFees ? [{ value: 'balance', label: 'Sort: Fee Balance' }] : []),
            ]}
          />
        </div>
      </div>

      {/* Empty state if academy has 0 students */}
      {students.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No Students Added Yet"
          description="Your academy directory is clean and ready. Enroll your first student to start tracking attendance, fee receipts, and complaints."
          actionLabel={canAdd ? 'Add First Student' : undefined}
          onAction={canAdd ? openAddStudentModal : undefined}
        />
      ) : viewMode === 'grid' ? (
        /* GRID VIEW */
        enrichedStudents.length === 0 ? (
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-8 text-center text-xs text-[#64748B]">
            No students match the selected search or filter criteria.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 sm:gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {enrichedStudents.map(({ student: s, className, sectionName, summary, attRate, monthlyFee }) => (
              <div
                key={s.id}
                onClick={() => navigate(`/students/${s.id}`)}
                className="group flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-white p-3 shadow-xs transition-all duration-150 hover:-translate-y-0.5 hover:border-[#4F46E5]/50 hover:shadow-[0_6px_18px_rgba(79,70,229,0.09)] cursor-pointer"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={s.photoUrl}
                        alt={`${s.firstName} ${s.lastName}`}
                        referrerPolicy="no-referrer"
                        className="h-10 w-10 rounded-lg border border-[#C7D2FE] ring-2 ring-[#EEF2FF] object-cover shrink-0 bg-[#F8FAFC]"
                      />
                      <div className="min-w-0">
                        <h3 className="font-display text-[13px] font-bold text-[#0F172A] truncate group-hover:text-[#4F46E5]">
                          {s.firstName} {s.lastName}
                        </h3>
                        <div className="text-[11px] text-[#64748B] truncate">
                          S/O {s.guardian.fatherName}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5">
                          <span className="rounded bg-[#E0F2FE] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#0369A1] tabular-nums">
                            #{s.rollNo}
                          </span>
                          <span className="font-mono text-[10px] text-[#64748B] truncate">
                            {s.admissionNo}
                          </span>
                        </div>
                      </div>
                    </div>
                    <StatusBadge label={s.status} />
                  </div>

                  <div className="mt-2.5 grid grid-cols-2 gap-2 rounded-lg border border-[#E0E7FF]/70 bg-gradient-to-r from-[#F0F9FF] via-[#F8FAFC] to-[#EEF2FF]/75 p-2 text-xs">
                    <div className="min-w-0">
                      <div className="text-[10px] text-[#64748B]">Class</div>
                      <div className="font-semibold text-[#1E1B4B] truncate">{className}</div>
                      <div className="text-[10px] text-[#64748B] truncate">{sectionName}</div>
                    </div>
                    <div>
                      <div className="flex items-center justify-between text-[10px] text-[#64748B]">
                        <span>Attendance</span>
                        <span className="truncate">{currentMonthLabel.split(' ')[0]}</span>
                      </div>
                      <div
                        className={`font-mono text-xs font-bold tabular-nums ${
                          attRate >= 85
                            ? 'text-[#10B981]'
                            : attRate >= 70
                            ? 'text-[#F97316]'
                            : 'text-[#E11D48]'
                        }`}
                      >
                        {attRate}%
                      </div>
                      <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-white/90">
                        <div
                          className={`h-full rounded-full ${
                            attRate >= 85
                              ? 'bg-[#10B981]'
                              : attRate >= 70
                              ? 'bg-[#F97316]'
                              : 'bg-[#E11D48]'
                          }`}
                          style={{ width: `${attRate}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="mt-2 flex items-center justify-between text-xs gap-2">
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#64748B] truncate">
                      <Phone className="h-3 w-3 text-[#2563EB] shrink-0" />
                      {s.guardian.guardianPhone}
                    </span>
                    {canViewFees && <StatusBadge label={summary.displayFeeStatus} />}
                  </div>

                  {canViewFees && (
                    <div className="mt-2 flex items-center justify-between border-t border-[#F1F5F9] pt-1.5 text-[11px]">
                      <span className="text-[#64748B]">
                        Fee: {formatCurrency(monthlyFee, settings.currencySymbol)}
                      </span>
                      <span
                        className={`font-mono font-bold tabular-nums ${
                          summary.remainingBalance > 0 ? 'text-[#DC2626]' : 'text-[#16A34A]'
                        }`}
                      >
                        {summary.remainingBalance > 0
                          ? `Due ${formatCurrency(summary.remainingBalance, settings.currencySymbol)}`
                          : 'Cleared'}
                      </span>
                    </div>
                  )}
                </div>

                <div
                  className="mt-2.5 flex items-center justify-end gap-1 border-t border-[#E2E8F0] pt-2 no-print"
                  onClick={(e) => e.stopPropagation()}
                >
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => navigate(`/students/${s.id}`)}
                  >
                    <Eye className="h-3.5 w-3.5 text-[#2563EB]" />
                    Profile
                  </Button>
                  {canEdit && (
                    <Button size="sm" variant="ghost" onClick={() => openEditStudentModal(s)}>
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </Button>
                  )}
                  {canReceiveFee && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => navigate(`/cash-desk?studentId=${s.id}`)}
                    >
                      <Receipt className="h-3.5 w-3.5 text-[#16A34A]" />
                      Fee
                    </Button>
                  )}
                  {adminMode && (
                    <Button
                      size="icon"
                      variant="ghost"
                      title="Delete Student"
                      onClick={() => setDeleteTarget(s)}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-[#DC2626]" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        /* LIST VIEW: Compact mobile cards + Full Desktop DataTable */
        <>
          <div className="space-y-2 md:hidden">
            {enrichedStudents.length === 0 ? (
              <div className="rounded-xl border border-[#E2E8F0] bg-white p-8 text-center text-xs text-[#64748B]">
                No students match the selected search or filter criteria.
              </div>
            ) : (
              enrichedStudents.map(({ student: s, className, summary }) => (
                <div
                  key={s.id}
                  onClick={() => navigate(`/students/${s.id}`)}
                  className="rounded-xl border border-[#E2E8F0] bg-white p-3 shadow-xs hover:border-[#4F46E5]/40 active:bg-[#F8FAFC] cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={s.photoUrl}
                        alt={`${s.firstName} ${s.lastName}`}
                        referrerPolicy="no-referrer"
                        className="h-9 w-9 rounded-lg border border-[#C7D2FE] ring-1 ring-[#EEF2FF] object-cover shrink-0 bg-[#F8FAFC]"
                      />
                      <div className="min-w-0">
                        <div className="truncate text-[13px] font-bold text-[#0F172A]">
                          {s.firstName} {s.lastName}
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] text-[#64748B]">
                          <span className="font-mono font-semibold text-[#0369A1]">#{s.rollNo}</span>
                          <span>·</span>
                          <span className="truncate">{className}</span>
                        </div>
                      </div>
                    </div>
                    {canViewFees ? (
                      <StatusBadge label={summary.displayFeeStatus} />
                    ) : (
                      <StatusBadge label={s.status} />
                    )}
                  </div>

                  <div
                    className="mt-2.5 flex items-center justify-between gap-2 border-t border-[#F1F5F9] pt-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <span className="font-mono text-[11px] text-[#64748B] tabular-nums">
                      {canViewFees
                        ? summary.remainingBalance > 0
                          ? `Due: ${formatCurrency(summary.remainingBalance, settings.currencySymbol)}`
                          : 'Fee Cleared'
                        : s.guardian.guardianPhone}
                    </span>
                    <div className="flex items-center gap-1">
                      {canEdit && (
                        <Button size="icon" variant="ghost" title="Edit" onClick={() => openEditStudentModal(s)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                      )}
                      {canReceiveFee && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => navigate(`/cash-desk?studentId=${s.id}`)}
                        >
                          <Receipt className="h-3.5 w-3.5 text-[#16A34A]" />
                          Fee
                        </Button>
                      )}
                      {adminMode && (
                        <Button size="icon" variant="ghost" title="Delete" onClick={() => setDeleteTarget(s)}>
                          <Trash2 className="h-3.5 w-3.5 text-[#DC2626]" />
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="hidden md:block">
            <DataTable
              data={enrichedStudents}
              columns={columns}
              onRowClick={(row) => navigate(`/students/${row.student.id}`)}
              hideSearch
              pageSize={15}
            />
          </div>
        </>
      )}

      {/* Delete Confirmation Dialog */}
      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && !deleting && setDeleteTarget(null)}
        title={`Delete ${deleteTarget?.firstName} ${deleteTarget?.lastName}?`}
        description="This permanently removes the student from the directory, attendance register, and complaints list."
        confirmLabel={deleting ? 'Deleting...' : 'Delete Student'}
        destructive
        onConfirm={() => {
          void handleConfirmDelete();
        }}
      />
    </div>
  );
}
