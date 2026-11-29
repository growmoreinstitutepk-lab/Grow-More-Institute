import * as React from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  Edit3,
  Lock,
  MessageSquareWarning,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useErpStore } from '@/store/useErpStore';
import type { ComplaintCategory, ComplaintPriority, DisciplineRecord } from '@/types/erp';
import { isAdminRole, getEffectiveAssignedClassIds } from '@/lib/permissions';
import { getFixedClassOrder } from '@/data/fixedClasses';
import { getTodayIso } from '@/lib/dateUtils';
import { formatDate } from '@/lib/utils';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatCard } from '@/components/shared/StatCard';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { FormDrawer } from '@/components/shared/FormDrawer';
import { ConfirmationDialog } from '@/components/shared/ConfirmationDialog';
import { EmptyState } from '@/components/shared/EmptyState';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Checkbox, Textarea } from '@/components/ui/controls';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';

const COMPLAINT_CATEGORIES: ComplaintCategory[] = [
  'Discipline',
  'Attendance',
  'Academic Performance',
  'Homework',
  'Behavior',
  'Parent Communication',
  'Other',
];

function normalizeComplaintStatus(status: DisciplineRecord['status']): 'pending' | 'in_progress' | 'resolved' {
  if (status === 'resolved' || status === 'recognized') return 'resolved';
  if (status === 'in_progress' || status === 'follow_up') return 'in_progress';
  return 'pending';
}

export function DisciplinePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const students = useErpStore((s) => s.students);
  const classes = useErpStore((s) => s.classes);
  const sections = useErpStore((s) => s.sections);
  const staff = useErpStore((s) => s.staff);
  const disciplineRecords = useErpStore((s) => s.disciplineRecords);
  const session = useErpStore((s) => s.session);
  const selectedCampusId = useErpStore((s) => s.selectedCampusId);
  const settings = useErpStore((s) => s.settings);

  const userRecord = useErpStore((s) => s.userRecord);
  const rawStoredClasses = useErpStore((s) => s.rawStoredClasses);

  const addDisciplineRecord = useErpStore((s) => s.addDisciplineRecord);
  const updateComplaint = useErpStore((s) => s.updateComplaint);
  const deleteComplaint = useErpStore((s) => s.deleteComplaint);

  const adminMode = isAdminRole(session.role);
  const assignedClassSet = React.useMemo(
    () => new Set(getEffectiveAssignedClassIds(userRecord, staff, rawStoredClasses)),
    [userRecord, staff, rawStoredClasses]
  );
  const sortedClasses = React.useMemo(
    () => [...classes].sort((a, b) => getFixedClassOrder(a.id) - getFixedClassOrder(b.id)),
    [classes]
  );

  const scopedStudents = React.useMemo(() => {
    return students.filter((s) => {
      if (s.status !== 'active') return false;
      if (adminMode) {
        if (selectedCampusId !== 'all' && s.campusId !== selectedCampusId) return false;
      } else {
        if (!assignedClassSet.has(s.classId)) return false;
      }
      return true;
    });
  }, [students, adminMode, selectedCampusId, assignedClassSet]);

  const scopedStudentIds = React.useMemo(
    () => new Set(scopedStudents.map((s) => s.id)),
    [scopedStudents]
  );

  const [searchQuery, setSearchQuery] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<'all' | 'pending' | 'in_progress' | 'resolved'>('all');
  const [categoryFilter, setCategoryFilter] = React.useState<'all' | ComplaintCategory>('all');
  const [priorityFilter, setPriorityFilter] = React.useState<'all' | ComplaintPriority>('all');
  const [classFilter, setClassFilter] = React.useState('all');

  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [editingRecord, setEditingRecord] = React.useState<DisciplineRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<DisciplineRecord | null>(null);
  const [deleting, setDeleting] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  const [form, setForm] = React.useState({
    studentId: scopedStudents[0]?.id ?? students[0]?.id ?? '',
    complaintCategory: 'Discipline' as ComplaintCategory,
    priority: 'medium' as ComplaintPriority,
    title: '',
    description: '',
    followUpDate: '',
    confidential: false,
    staffNotes: '',
    status: 'pending' as 'pending' | 'in_progress' | 'resolved',
  });

  // Support ?action=new&studentId=...
  React.useEffect(() => {
    const action = searchParams.get('action');
    const prefillStudent = searchParams.get('studentId');
    if (action === 'new') {
      setEditingRecord(null);
      setForm({
        studentId:
          prefillStudent && scopedStudentIds.has(prefillStudent)
            ? prefillStudent
            : scopedStudents[0]?.id ?? '',
        complaintCategory: 'Discipline',
        priority: 'medium',
        title: '',
        description: '',
        followUpDate: '',
        confidential: false,
        staffNotes: '',
        status: 'pending',
      });
      setDrawerOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams, scopedStudentIds, scopedStudents]);

  const scopedRecords = React.useMemo(() => {
    return disciplineRecords.filter((rec) => scopedStudentIds.has(rec.studentId));
  }, [disciplineRecords, scopedStudentIds]);

  const filtered = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedRecords.filter((rec) => {
      const stu = students.find((s) => s.id === rec.studentId);
      const normStatus = normalizeComplaintStatus(rec.status);
      if (statusFilter !== 'all' && normStatus !== statusFilter) return false;
      if (categoryFilter !== 'all' && (rec.complaintCategory ?? 'Other') !== categoryFilter) {
        return false;
      }
      if (priorityFilter !== 'all' && (rec.priority ?? 'medium') !== priorityFilter) return false;
      if (classFilter !== 'all' && stu?.classId !== classFilter) return false;
      if (q) {
        const studentName = stu ? `${stu.firstName} ${stu.lastName}`.toLowerCase() : '';
        const match =
          studentName.includes(q) ||
          (stu?.admissionNo.toLowerCase().includes(q) ?? false) ||
          rec.title.toLowerCase().includes(q) ||
          rec.description.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [scopedRecords, students, statusFilter, categoryFilter, priorityFilter, classFilter, searchQuery]);

  const totalCount = scopedRecords.length;
  const pendingCount = scopedRecords.filter(
    (d) => normalizeComplaintStatus(d.status) === 'pending'
  ).length;
  const inProgressCount = scopedRecords.filter(
    (d) => normalizeComplaintStatus(d.status) === 'in_progress'
  ).length;
  const resolvedCount = scopedRecords.filter(
    (d) => normalizeComplaintStatus(d.status) === 'resolved'
  ).length;

  const openNewDrawer = () => {
    setEditingRecord(null);
    setForm({
      studentId: scopedStudents[0]?.id ?? '',
      complaintCategory: 'Discipline',
      priority: 'medium',
      title: '',
      description: '',
      followUpDate: '',
      confidential: false,
      staffNotes: '',
      status: 'pending',
    });
    setDrawerOpen(true);
  };

  const openEditDrawer = (rec: DisciplineRecord) => {
    setEditingRecord(rec);
    setForm({
      studentId: rec.studentId,
      complaintCategory: rec.complaintCategory ?? 'Other',
      priority: rec.priority ?? 'medium',
      title: rec.title,
      description: rec.description,
      followUpDate: rec.followUpDate ?? '',
      confidential: rec.confidential,
      staffNotes: rec.staffNotes,
      status: normalizeComplaintStatus(rec.status),
    });
    setDrawerOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!form.title.trim() || !form.studentId) {
      toast.error('Please select a student and enter a complaint title.');
      return;
    }

    setSaving(true);
    try {
      if (editingRecord) {
        await updateComplaint(editingRecord.id, {
          complaintCategory: form.complaintCategory,
          priority: form.priority,
          title: form.title.trim(),
          description: form.description.trim(),
          followUpDate: form.followUpDate || undefined,
          confidential: form.confidential,
          staffNotes: form.staffNotes.trim(),
          status: form.status,
        });
        toast.success('Complaint updated');
      } else {
        const stu = students.find((s) => s.id === form.studentId);
        await addDisciplineRecord({
          studentId: form.studentId,
          campusId: stu?.campusId ?? 'camp_main',
          classId: stu?.classId ?? '',
          date: getTodayIso(),
          type: 'complaint',
          complaintCategory: form.complaintCategory,
          priority: form.priority,
          title: form.title.trim(),
          description: form.description.trim(),
          status: form.status,
          followUpDate: form.followUpDate || undefined,
          confidential: form.confidential,
          recordedBy: session.name || session.email,
          staffNotes: form.staffNotes.trim(),
        });
        toast.success('Submitted student complaint');
      }
      setDrawerOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save complaint.');
    } finally {
      setSaving(false);
    }
  };

  const selectedFormStudent = students.find((s) => s.id === form.studentId);
  const selectedFormClass = classes.find((c) => c.id === selectedFormStudent?.classId);
  const selectedFormSection = sections.find((sec) => sec.id === selectedFormStudent?.sectionId);

  return (
    <div className="space-y-3.5 sm:space-y-4">
      <PageHeader
        title="Complaints Management"
        description="Log, prioritize, and track student discipline, attendance, homework, academic, and parent communication complaints."
        breadcrumbs={[
          { label: settings.academyName?.trim() || 'Growmore Academy' },
          { label: 'Complaints' },
        ]}
        actions={
          <Button size="sm" variant="primary" onClick={openNewDrawer}>
            <Plus className="h-3.5 w-3.5" />
            Add Complaint
          </Button>
        }
      />

      {/* Colorful KPI Cards */}
      <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
        <StatCard
          label="Total Complaints"
          value={totalCount}
          subtext="Scoped to visible classes"
          icon={MessageSquareWarning}
          tone="blue"
          onClick={() => setStatusFilter('all')}
        />
        <StatCard
          label="Pending"
          value={pendingCount}
          subtext="Needs review"
          icon={Clock}
          tone="red"
          onClick={() => setStatusFilter('pending')}
        />
        <StatCard
          label="In Progress"
          value={inProgressCount}
          subtext="Active follow-up"
          icon={Edit3}
          tone="orange"
          onClick={() => setStatusFilter('in_progress')}
        />
        <StatCard
          label="Resolved"
          value={resolvedCount}
          subtext="Closed cases"
          icon={CheckCircle2}
          tone="green"
          onClick={() => setStatusFilter('resolved')}
        />
      </div>

      {/* Filters */}
      <Card className="border-[#E0E7FF]">
        <CardContent className="grid grid-cols-2 gap-2 p-2.5 sm:p-3.5 sm:grid-cols-5">
          <div className="relative col-span-2 sm:col-span-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search student or title..."
              className="pl-9"
            />
          </div>
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            options={[
              { value: 'all', label: 'All Statuses' },
              { value: 'pending', label: 'Pending' },
              { value: 'in_progress', label: 'In Progress' },
              { value: 'resolved', label: 'Resolved' },
            ]}
          />
          <Select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as typeof categoryFilter)}
            options={[
              { value: 'all', label: 'All Categories' },
              ...COMPLAINT_CATEGORIES.map((c) => ({ value: c, label: c })),
            ]}
          />
          <Select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as typeof priorityFilter)}
            options={[
              { value: 'all', label: 'All Priorities' },
              { value: 'high', label: 'High Priority' },
              { value: 'medium', label: 'Medium Priority' },
              { value: 'low', label: 'Low Priority' },
            ]}
          />
          <Select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            options={[
              { value: 'all', label: 'All Classes' },
              ...sortedClasses
                .filter((c) => (adminMode ? selectedCampusId === 'all' || c.campusId === selectedCampusId : assignedClassSet.has(c.id)))
                .map((c) => ({ value: c.id, label: c.name })),
            ]}
          />
        </CardContent>
      </Card>

      {/* Register Table */}
      <Card>
        <CardHeader>
          <CardTitle>Complaint Register ({filtered.length})</CardTitle>
          <CardDescription>Click a status button or Edit to add staff follow-up notes</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {filtered.length === 0 ? (
            <EmptyState
              title="No matching complaints"
              description="Try clearing your filters or log a new student complaint."
              actionLabel="Add Complaint"
              onAction={openNewDrawer}
            />
          ) : (
            <>
              {/* Mobile Complaint Cards */}
              <div className="divide-y divide-[#E2E8F0] md:hidden">
                {filtered.map((rec) => {
                  const stu = students.find((s) => s.id === rec.studentId);
                  const cls = classes.find((c) => c.id === stu?.classId);
                  const normStatus = normalizeComplaintStatus(rec.status);
                  const statusLabel =
                    normStatus === 'in_progress'
                      ? 'In Progress'
                      : normStatus === 'pending'
                      ? 'Pending'
                      : 'Resolved';
                  return (
                    <div
                      key={rec.id}
                      className={`p-3 space-y-2 ${
                        normStatus === 'resolved'
                          ? 'bg-[#ECFDF5]/25'
                          : normStatus === 'in_progress'
                          ? 'bg-[#FFF7ED]/30'
                          : 'bg-[#FFF1F2]/20'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-[13px] font-bold text-[#0B1736]">
                            {rec.confidential && (
                              <Lock className="h-3.5 w-3.5 text-[#DC2626] shrink-0" aria-label="Confidential" />
                            )}
                            <span className="truncate">{rec.title}</span>
                          </div>
                          <div className="text-[11px] text-[#64748B]">
                            {stu ? `${stu.firstName} ${stu.lastName}` : rec.studentId}
                            {cls ? ` · ${cls.name}` : ''} · {formatDate(rec.date)}
                          </div>
                        </div>
                        <StatusBadge label={statusLabel} />
                      </div>

                      {rec.description && (
                        <p className="text-xs text-[#475569] line-clamp-2">{rec.description}</p>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                        <div className="flex items-center gap-1.5 text-[11px] text-[#64748B]">
                          <span>{rec.complaintCategory ?? 'Discipline'}</span>
                          <span>·</span>
                          <StatusBadge label={rec.priority ?? 'medium'} />
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Select
                            aria-label="Update complaint status"
                            className="h-8 w-28 text-xs"
                            value={normStatus}
                            onChange={(e) => {
                              const next = e.target.value as 'pending' | 'in_progress' | 'resolved';
                              void updateComplaint(rec.id, { status: next })
                                .then(() => toast.success(`Marked complaint ${next.replace('_', ' ')}`))
                                .catch((err) =>
                                  toast.error(err instanceof Error ? err.message : 'Update failed.')
                                );
                            }}
                            options={[
                              { value: 'pending', label: 'Pending' },
                              { value: 'in_progress', label: 'In Progress' },
                              { value: 'resolved', label: 'Resolved' },
                            ]}
                          />
                          <Button size="sm" variant="outline" onClick={() => openEditDrawer(rec)}>
                            Edit
                          </Button>
                          {adminMode && (
                            <Button
                              size="icon"
                              variant="ghost"
                              title="Delete Complaint"
                              onClick={() => setDeleteTarget(rec)}
                            >
                              <Trash2 className="h-3.5 w-3.5 text-[#DC2626]" />
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Student &amp; Class</TableHead>
                      <TableHead>Category &amp; Priority</TableHead>
                      <TableHead>Complaint Summary &amp; Notes</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Workflow</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map((rec) => {
                      const stu = students.find((s) => s.id === rec.studentId);
                      const cls = classes.find((c) => c.id === stu?.classId);
                      const normStatus = normalizeComplaintStatus(rec.status);
                      const statusLabel =
                        normStatus === 'in_progress'
                          ? 'In Progress'
                          : normStatus === 'pending'
                          ? 'Pending'
                          : 'Resolved';
                      return (
                        <TableRow key={rec.id}>
                          <TableCell className="font-mono text-xs tabular-nums whitespace-nowrap">
                            <div>{formatDate(rec.date)}</div>
                            {rec.followUpDate && (
                              <div className="text-[11px] text-[#64748B]">
                                Follow-up: {formatDate(rec.followUpDate)}
                              </div>
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="font-semibold text-[#0B1736]">
                              {stu ? `${stu.firstName} ${stu.lastName}` : rec.studentId}
                            </div>
                            <div className="text-xs text-[#64748B] tabular-nums">
                              {cls?.name ?? '—'} {stu ? `· Roll #${stu.rollNo}` : ''}
                            </div>
                          </TableCell>
                          <TableCell className="space-y-1">
                            <div className="text-xs font-medium text-[#17233B]">
                              {rec.complaintCategory ?? 'Discipline'}
                            </div>
                            <StatusBadge label={rec.priority ?? 'medium'} />
                          </TableCell>
                          <TableCell className="max-w-md">
                            <div className="flex items-center gap-1.5 font-semibold text-sm text-[#0B1736]">
                              {rec.confidential && (
                                <Lock className="h-3.5 w-3.5 text-[#DC2626] shrink-0" aria-label="Confidential" />
                              )}
                              <span>{rec.title}</span>
                            </div>
                            <div className="text-xs text-[#64748B] mt-0.5">{rec.description}</div>
                            {rec.staffNotes && (
                              <div className="mt-1 rounded-lg bg-[#EEF2FF] px-2.5 py-1 text-[11px] text-[#3730A3]">
                                Note: {rec.staffNotes} · <span className="text-[#64748B]">By {rec.recordedBy}</span>
                              </div>
                            )}
                          </TableCell>
                          <TableCell>
                            <StatusBadge label={statusLabel} />
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                              <Select
                                className="h-8 w-32 text-xs"
                                value={normStatus}
                                onChange={(e) => {
                                  const next = e.target.value as 'pending' | 'in_progress' | 'resolved';
                                  void updateComplaint(rec.id, { status: next })
                                    .then(() => toast.success(`Marked complaint ${next.replace('_', ' ')}`))
                                    .catch((err) =>
                                      toast.error(err instanceof Error ? err.message : 'Update failed.')
                                    );
                                }}
                                options={[
                                  { value: 'pending', label: 'Pending' },
                                  { value: 'in_progress', label: 'In Progress' },
                                  { value: 'resolved', label: 'Resolved' },
                                ]}
                              />
                              <Button size="sm" variant="outline" onClick={() => openEditDrawer(rec)}>
                                Edit
                              </Button>
                              {adminMode && (
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  title="Delete Complaint"
                                  onClick={() => setDeleteTarget(rec)}
                                >
                                  <Trash2 className="h-4 w-4 text-[#DC2626]" />
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Add / Edit Complaint Drawer */}
      <FormDrawer
        open={drawerOpen}
        onOpenChange={(o) => !saving && setDrawerOpen(o)}
        title={editingRecord ? 'Update Complaint & Staff Notes' : 'Submit Student Complaint'}
        footer={
          <>
            <Button variant="outline" disabled={saving} onClick={() => setDrawerOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="complaint-form" variant="primary" disabled={saving}>
              {saving ? 'Saving...' : editingRecord ? 'Save Changes' : 'Submit Complaint'}
            </Button>
          </>
        }
      >
        <form id="complaint-form" onSubmit={handleSave} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Student *</Label>
            {scopedStudents.length === 0 && !editingRecord ? (
              <div className="rounded-xl border border-[#F59E0B]/40 bg-[#FFFBEB] px-3 py-2 text-xs text-[#92400E]">
                Enroll an active student first before submitting a complaint.
              </div>
            ) : (
              <Select
                disabled={Boolean(editingRecord)}
                value={form.studentId}
                onChange={(e) => setForm((f) => ({ ...f, studentId: e.target.value }))}
                options={scopedStudents.map((s) => ({
                  value: s.id,
                  label: `Roll #${s.rollNo} — ${s.firstName} ${s.lastName} (${classes.find((c) => c.id === s.classId)?.name ?? ''})`,
                }))}
              />
            )}
            {selectedFormStudent && (
              <div className="rounded-lg bg-[#F4F7FC] px-3 py-2 text-xs text-[#64748B]">
                Class: <strong className="text-[#17233B]">{selectedFormClass?.name}</strong> (
                {selectedFormSection?.name || 'No Section'}) · Roll #{selectedFormStudent.rollNo} · Father:{' '}
                {selectedFormStudent.guardian.fatherName}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Category</Label>
              <Select
                value={form.complaintCategory}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    complaintCategory: e.target.value as ComplaintCategory,
                  }))
                }
                options={COMPLAINT_CATEGORIES.map((c) => ({ value: c, label: c }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Priority</Label>
              <Select
                value={form.priority}
                onChange={(e) =>
                  setForm((f) => ({ ...f, priority: e.target.value as ComplaintPriority }))
                }
                options={[
                  { value: 'low', label: 'Low' },
                  { value: 'medium', label: 'Medium' },
                  { value: 'high', label: 'High' },
                ]}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Complaint Title *</Label>
            <Input
              placeholder="e.g., Repeated late arrival to morning assembly"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label>Description</Label>
            <Textarea
              rows={3}
              placeholder="Detailed incident or academic concern..."
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select
                value={form.status}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    status: e.target.value as 'pending' | 'in_progress' | 'resolved',
                  }))
                }
                options={[
                  { value: 'pending', label: 'Pending' },
                  { value: 'in_progress', label: 'In Progress' },
                  { value: 'resolved', label: 'Resolved' },
                ]}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Follow-Up Date</Label>
              <Input
                type="date"
                value={form.followUpDate}
                onChange={(e) => setForm((f) => ({ ...f, followUpDate: e.target.value }))}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Action Taken / Staff Notes</Label>
            <Textarea
              rows={2}
              placeholder="Parent called, warning issued, follow-up scheduled..."
              value={form.staffNotes}
              onChange={(e) => setForm((f) => ({ ...f, staffNotes: e.target.value }))}
            />
          </div>

          <label className="flex items-center gap-2 text-xs cursor-pointer">
            <Checkbox
              checked={form.confidential}
              onCheckedChange={(v) => setForm((f) => ({ ...f, confidential: v }))}
            />
            <span>Mark as confidential (internal admin &amp; teacher review only)</span>
          </label>
        </form>
      </FormDrawer>

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && !deleting && setDeleteTarget(null)}
        title="Delete Complaint Record?"
        description={`Remove "${deleteTarget?.title ?? ''}" permanently from Firebase Firestore?`}
        confirmLabel={deleting ? 'Deleting...' : 'Delete Complaint'}
        destructive
        onConfirm={() => {
          if (!deleteTarget || deleting) return;
          setDeleting(true);
          void deleteComplaint(deleteTarget.id)
            .then(() => {
              toast.success('Deleted complaint record');
              setDeleteTarget(null);
            })
            .catch((err) => {
              toast.error(err instanceof Error ? err.message : 'Failed to delete complaint');
            })
            .finally(() => setDeleting(false));
        }}
      />
    </div>
  );
}
