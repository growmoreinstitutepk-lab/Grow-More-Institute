import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookOpen,
  Edit3,
  Eye,
  KeyRound,
  Mail,
  Plus,
  Power,
  Search,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { useErpStore } from '@/store/useErpStore';
import { SUPER_ADMIN_EMAIL } from '@/services/firestoreErp';
import type { StaffMember } from '@/types/erp';
import { ASSETS } from '@/data/defaults';
import { getTodayIso } from '@/lib/dateUtils';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatCard } from '@/components/shared/StatCard';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { FormDrawer } from '@/components/shared/FormDrawer';
import { ConfirmationDialog } from '@/components/shared/ConfirmationDialog';
import { EmptyState } from '@/components/shared/EmptyState';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/controls';
import { toast } from 'sonner';

export function TeachersPage() {
  const navigate = useNavigate();
  const selectedCampusId = useErpStore((s) => s.selectedCampusId);
  const campuses = useErpStore((s) => s.campuses);
  const staff = useErpStore((s) => s.staff);
  const classes = useErpStore((s) => s.classes);
  const sections = useErpStore((s) => s.sections);
  const subjects = useErpStore((s) => s.subjects);
  const students = useErpStore((s) => s.students);
  const settings = useErpStore((s) => s.settings);

  const addStaffMember = useErpStore((s) => s.addStaffMember);
  const updateStaffMember = useErpStore((s) => s.updateStaffMember);
  const deleteStaffMember = useErpStore((s) => s.deleteStaffMember);
  const sendTeacherPasswordResetEmail = useErpStore((s) => s.sendTeacherPasswordResetEmail);

  const [searchQuery, setSearchQuery] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<'all' | 'active' | 'inactive'>('all');
  const [classFilter, setClassFilter] = React.useState('all');

  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [editingTeacher, setEditingTeacher] = React.useState<StaffMember | null>(null);
  const [resetTarget, setResetTarget] = React.useState<StaffMember | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<StaffMember | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [sendingReset, setSendingReset] = React.useState(false);

  const [form, setForm] = React.useState({
    employeeNo: '',
    campusId: campuses[0]?.id ?? 'camp_main',
    firstName: '',
    lastName: '',
    designation: 'Subject Teacher',
    department: 'Academics',
    phone: '',
    email: '',
    initialPassword: '',
    qualification: 'M.Sc / M.Phil',
    status: 'active' as 'active' | 'inactive',
    assignedClassIds: [] as string[],
    assignedSectionIds: [] as string[],
    assignedSubjectIds: [] as string[],
  });

  const allTeachers = React.useMemo(
    () => staff.filter((m) => m.roleType === 'teacher'),
    [staff]
  );

  const filteredTeachers = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allTeachers.filter((m) => {
      if (selectedCampusId !== 'all' && m.campusId !== selectedCampusId) return false;
      if (statusFilter !== 'all' && m.status !== statusFilter) return false;
      if (classFilter !== 'all' && !m.assignedClassIds.includes(classFilter)) return false;
      if (q) {
        const full = `${m.firstName} ${m.lastName}`.toLowerCase();
        const hit =
          full.includes(q) ||
          m.employeeNo.toLowerCase().includes(q) ||
          m.email.toLowerCase().includes(q) ||
          m.designation.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [allTeachers, selectedCampusId, statusFilter, classFilter, searchQuery]);

  const activeTeachersCount = allTeachers.filter((t) => t.status === 'active').length;
  const coveredClassIds = new Set(allTeachers.flatMap((t) => t.assignedClassIds));
  const coveredSubjectIds = new Set(allTeachers.flatMap((t) => t.assignedSubjectIds));

  const openAdd = () => {
    setEditingTeacher(null);
    setForm({
      employeeNo: `EMP-${101 + allTeachers.length}`,
      campusId: selectedCampusId === 'all' ? campuses[0]?.id ?? 'camp_main' : selectedCampusId,
      firstName: '',
      lastName: '',
      designation: 'Subject Teacher',
      department: 'Sciences',
      phone: '',
      email: '',
      initialPassword: '',
      qualification: 'M.Sc / M.Phil',
      status: 'active',
      assignedClassIds: classes[0] ? [classes[0].id] : [],
      assignedSectionIds: [],
      assignedSubjectIds: [],
    });
    setDrawerOpen(true);
  };

  const openEdit = (teacher: StaffMember) => {
    setEditingTeacher(teacher);
    setForm({
      employeeNo: teacher.employeeNo,
      campusId: teacher.campusId,
      firstName: teacher.firstName,
      lastName: teacher.lastName,
      designation: teacher.designation,
      department: teacher.department,
      phone: teacher.phone,
      email: teacher.email,
      initialPassword: '',
      qualification: teacher.qualification,
      status: teacher.status === 'inactive' ? 'inactive' : 'active',
      assignedClassIds: [...teacher.assignedClassIds],
      assignedSectionIds: [...(teacher.assignedSectionIds ?? [])],
      assignedSubjectIds: [...teacher.assignedSubjectIds],
    });
    setDrawerOpen(true);
  };

  const toggleInArray = (arr: string[], item: string) =>
    arr.includes(item) ? arr.filter((x) => x !== item) : [...arr, item];

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.firstName.trim() || !form.email.trim()) {
      toast.error('Teacher first name and login email are required.');
      return;
    }
    const normalizedEmail = form.email.trim().toLowerCase();
    if (normalizedEmail === SUPER_ADMIN_EMAIL) {
      toast.error(`${SUPER_ADMIN_EMAIL} is reserved exclusively for the Super Admin account.`);
      return;
    }
    const duplicateTeacher = staff.find(
      (t) =>
        t.id !== editingTeacher?.id &&
        t.email.trim().toLowerCase() === normalizedEmail
    );
    if (duplicateTeacher) {
      toast.error(`A teacher profile with email ${normalizedEmail} already exists.`);
      return;
    }
    if (!editingTeacher && form.initialPassword.trim() && form.initialPassword.trim().length < 6) {
      toast.error('Initial password must be at least 6 characters (or leave blank for Google Sign-In).');
      return;
    }

    setSaving(true);
    try {
      if (editingTeacher) {
        await updateStaffMember(editingTeacher.id, {
          employeeNo: form.employeeNo.trim(),
          campusId: form.campusId,
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          designation: form.designation.trim(),
          department: form.department.trim(),
          phone: form.phone.trim(),
          email: form.email.trim().toLowerCase(),
          qualification: form.qualification.trim(),
          status: form.status,
          assignedClassIds: form.assignedClassIds,
          assignedSectionIds: form.assignedSectionIds,
          assignedSubjectIds: form.assignedSubjectIds,
        });
        toast.success(`Updated teacher ${form.firstName.trim()} ${form.lastName.trim()}`);
      } else {
        const result = await addStaffMember(
          {
            employeeNo: form.employeeNo.trim(),
            campusId: form.campusId,
            firstName: form.firstName.trim(),
            lastName: form.lastName.trim(),
            photoUrl: ASSETS.principalAvatar,
            roleType: 'teacher',
            designation: form.designation.trim(),
            department: form.department.trim(),
            phone: form.phone.trim(),
            email: form.email.trim().toLowerCase(),
            joiningDate: getTodayIso(),
            qualification: form.qualification.trim(),
            monthlySalary: 60000,
            status: form.status,
            assignedClassIds: form.assignedClassIds,
            assignedSectionIds: form.assignedSectionIds,
            assignedSubjectIds: form.assignedSubjectIds,
            documents: [],
          },
          form.initialPassword.trim() || undefined
        );
        if (result.authNote) {
          toast.info(result.authNote);
        } else {
          toast.success(
            result.authCreated
              ? `Created teacher account & Firebase login for ${form.firstName.trim()}`
              : `Added teacher ${form.firstName.trim()} (invite linked to ${form.email.trim().toLowerCase()})`
          );
        }
      }
      setDrawerOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to save teacher profile');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (member: StaffMember) => {
    const next = member.status === 'active' ? 'inactive' : 'active';
    try {
      await updateStaffMember(member.id, { status: next });
      toast.success(`${member.firstName} ${member.lastName} marked ${next}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update teacher status');
    }
  };

  const handleSendResetEmail = async () => {
    if (!resetTarget?.email) return;
    setSendingReset(true);
    try {
      await sendTeacherPasswordResetEmail(resetTarget.email);
      toast.success(`Password reset email sent to ${resetTarget.email}`);
      setResetTarget(null);
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : 'Could not send reset email. Ensure Email/Password auth is enabled in Firebase Console.'
      );
    } finally {
      setSendingReset(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Teacher Management"
        description="Manage faculty profiles, assign classes and sections, link teacher emails for Google or password login, and toggle active status."
        breadcrumbs={[
          { label: settings.academyName?.trim() || 'Growmore Academy' },
          { label: 'Teachers' },
        ]}
        actions={
          <Button variant="primary" onClick={openAdd}>
            <Plus className="h-4 w-4" />
            Add Teacher
          </Button>
        }
      />

      {/* Colorful KPIs */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4">
        <StatCard
          label="Total Teachers"
          value={allTeachers.length}
          subtext="Faculty directory"
          icon={Users}
          tone="blue"
        />
        <StatCard
          label="Active Teachers"
          value={activeTeachersCount}
          subtext="Enabled for portal login"
          icon={UserCheck}
          tone="green"
        />
        <StatCard
          label="Classes Covered"
          value={`${coveredClassIds.size} / ${classes.length}`}
          subtext="Assigned to faculty"
          icon={BookOpen}
          tone="purple"
        />
        <StatCard
          label="Subjects Taught"
          value={coveredSubjectIds.size}
          subtext="Active subject specialists"
          icon={BookOpen}
          tone="cyan"
        />
      </div>

      {/* Search & Filters */}
      <Card>
        <CardContent className="grid grid-cols-1 gap-3 pt-5 sm:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search teacher name, email, or EMP #..."
              className="pl-9"
            />
          </div>
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            options={[
              { value: 'all', label: 'All Statuses' },
              { value: 'active', label: 'Active Teachers' },
              { value: 'inactive', label: 'Inactive Teachers' },
            ]}
          />
          <Select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            options={[
              { value: 'all', label: 'Filter by Assigned Class' },
              ...classes.map((c) => ({ value: c.id, label: c.name })),
            ]}
          />
        </CardContent>
      </Card>

      {/* Teacher Cards Grid */}
      {filteredTeachers.length === 0 ? (
        <EmptyState
          title={allTeachers.length === 0 ? 'No teachers added yet' : 'No teachers match your search'}
          description={
            allTeachers.length === 0
              ? 'Add your first teacher account and assign their classes so they can sign in to the Teacher Portal.'
              : 'Adjust your search filter or add a new teacher account.'
          }
          actionLabel="Add Teacher"
          onAction={openAdd}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredTeachers.map((member) => {
            const assignedClasses = classes.filter((c) => member.assignedClassIds.includes(c.id));
            const assignedSections = sections.filter((s) =>
              (member.assignedSectionIds ?? []).includes(s.id)
            );
            const studentCount = students.filter(
              (st) => st.status === 'active' && member.assignedClassIds.includes(st.classId)
            ).length;

            return (
              <Card key={member.id} className="flex flex-col justify-between">
                <CardContent className="pt-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={member.photoUrl || ASSETS.principalAvatar}
                        alt={`${member.firstName} ${member.lastName}`}
                        referrerPolicy="no-referrer"
                        className="h-12 w-12 rounded-xl border border-[#E2E8F0] object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-sm text-[#0B1736]">
                          {member.firstName} {member.lastName}
                        </div>
                        <div className="truncate text-xs text-[#64748B]">{member.designation}</div>
                      </div>
                    </div>
                    <StatusBadge label={member.status} />
                  </div>

                  <div className="space-y-1.5 text-xs text-[#64748B]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-medium text-[#17233B]">
                        {member.employeeNo}
                      </span>
                      <span className="truncate">
                        {campuses.find((c) => c.id === member.campusId)?.name}
                      </span>
                    </div>
                    <div>{member.qualification}</div>
                    <div className="truncate text-[#17233B]">Login: {member.email}</div>
                    <div>Phone: {member.phone || '—'}</div>

                    <div className="pt-1">
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                        Assigned Classes ({studentCount} students)
                      </div>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {assignedClasses.length === 0 ? (
                          <span className="text-[11px] text-[#94A3B8]">No classes assigned</span>
                        ) : (
                          assignedClasses.map((cls) => (
                            <span
                              key={cls.id}
                              className="rounded-md bg-[#DBEAFE] px-2 py-0.5 text-[11px] font-medium text-[#1D4ED8]"
                            >
                              {cls.name}
                            </span>
                          ))
                        )}
                        {assignedSections.map((sec) => (
                          <span
                            key={sec.id}
                            className="rounded-md bg-[#F1F5F9] px-2 py-0.5 text-[11px] font-medium text-[#475569]"
                          >
                            Sec {sec.name}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-[#E2E8F0] pt-3">
                    <div className="flex items-center gap-1">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => navigate(`/teachers/${member.id}`)}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Profile
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => openEdit(member)}>
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit
                      </Button>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        size="icon"
                        variant="ghost"
                        title="Send Password Reset Email"
                        onClick={() => setResetTarget(member)}
                      >
                        <KeyRound className="h-4 w-4 text-[#2563EB]" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        title={member.status === 'active' ? 'Deactivate Teacher' : 'Activate Teacher'}
                        onClick={() => void handleToggleStatus(member)}
                      >
                        <Power
                          className={`h-4 w-4 ${
                            member.status === 'active' ? 'text-[#16A34A]' : 'text-[#94A3B8]'
                          }`}
                        />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        title="Delete Teacher"
                        onClick={() => setDeleteTarget(member)}
                      >
                        <Trash2 className="h-4 w-4 text-[#DC2626]" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Add / Edit Teacher Drawer */}
      <FormDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        title={editingTeacher ? `Edit Teacher: ${editingTeacher.firstName}` : 'Add New Teacher'}
        footer={
          <>
            <Button variant="outline" onClick={() => setDrawerOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form="teacher-form" variant="primary" disabled={saving}>
              {saving
                ? 'Saving...'
                : editingTeacher
                  ? 'Save Changes'
                  : 'Create Teacher Account'}
            </Button>
          </>
        }
      >
        <form id="teacher-form" onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Employee No</Label>
              <Input
                value={form.employeeNo}
                onChange={(e) => setForm((f) => ({ ...f, employeeNo: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Campus</Label>
              <Select
                value={form.campusId}
                onChange={(e) => setForm((f) => ({ ...f, campusId: e.target.value }))}
                options={campuses.map((c) => ({ value: c.id, label: c.name }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label>First Name *</Label>
              <Input
                value={form.firstName}
                onChange={(e) => setForm((f) => ({ ...f, firstName: e.target.value }))}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Last Name</Label>
              <Input
                value={form.lastName}
                onChange={(e) => setForm((f) => ({ ...f, lastName: e.target.value }))}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Designation</Label>
              <Input
                value={form.designation}
                onChange={(e) => setForm((f) => ({ ...f, designation: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Qualification</Label>
              <Input
                value={form.qualification}
                onChange={(e) => setForm((f) => ({ ...f, qualification: e.target.value }))}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Phone</Label>
              <Input
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Account Status</Label>
              <Select
                value={form.status}
                onChange={(e) =>
                  setForm((f) => ({ ...f, status: e.target.value as 'active' | 'inactive' }))
                }
                options={[
                  { value: 'active', label: 'Active' },
                  { value: 'inactive', label: 'Inactive' },
                ]}
              />
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
            <div className="space-y-1.5">
              <Label>Login Email *</Label>
              <Input
                type="email"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                placeholder="teacher@gmail.com"
                required
              />
              <p className="text-[11px] text-[#64748B]">
                Teachers can sign in with Google using this email, or with Email/Password if provisioned.
              </p>
            </div>
            {!editingTeacher && (
              <div className="space-y-1.5">
                <Label>Optional Initial Password (min 6 chars)</Label>
                <Input
                  type="password"
                  value={form.initialPassword}
                  onChange={(e) => setForm((f) => ({ ...f, initialPassword: e.target.value }))}
                  placeholder="Leave blank if teacher uses Google Sign-In"
                  autoComplete="new-password"
                />
                <p className="text-[11px] text-[#64748B]">
                  Passwords are sent directly to Firebase Authentication and are never stored in Firestore.
                </p>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <Label>Assign Classes</Label>
            <div className="grid grid-cols-1 gap-2 rounded-xl border border-[#E2E8F0] p-3">
              {classes.length === 0 ? (
                <p className="text-xs text-[#64748B]">
                  No classes configured yet. Create classes in Settings → Classes &amp; Sections.
                </p>
              ) : (
                classes.map((cls) => {
                  const clsSections = sections.filter((s) => s.classId === cls.id);
                  const checked = form.assignedClassIds.includes(cls.id);
                  return (
                    <div
                      key={cls.id}
                      className="space-y-1.5 border-b border-[#F1F5F9] pb-2 last:border-b-0 last:pb-0"
                    >
                      <label className="flex items-center gap-2 text-xs font-semibold text-[#0B1736] cursor-pointer">
                        <Checkbox
                          checked={checked}
                          onCheckedChange={() =>
                            setForm((f) => ({
                              ...f,
                              assignedClassIds: toggleInArray(f.assignedClassIds, cls.id),
                            }))
                          }
                        />
                        <span>{cls.name}</span>
                      </label>
                      {clsSections.length > 0 && (
                        <div className="ml-6 flex flex-wrap gap-3">
                          {clsSections.map((sec) => (
                            <label
                              key={sec.id}
                              className="flex items-center gap-1.5 text-xs text-[#64748B] cursor-pointer"
                            >
                              <Checkbox
                                checked={form.assignedSectionIds.includes(sec.id)}
                                onCheckedChange={() =>
                                  setForm((f) => ({
                                    ...f,
                                    assignedSectionIds: toggleInArray(
                                      f.assignedSectionIds,
                                      sec.id
                                    ),
                                  }))
                                }
                              />
                              <span>Section {sec.name}</span>
                            </label>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label>Assigned Subjects</Label>
            <div className="flex flex-wrap gap-2">
              {subjects.map((sub) => {
                const selected = form.assignedSubjectIds.includes(sub.id);
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() =>
                      setForm((f) => ({
                        ...f,
                        assignedSubjectIds: toggleInArray(f.assignedSubjectIds, sub.id),
                      }))
                    }
                    className={`rounded-lg border px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                      selected
                        ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8]'
                        : 'border-[#E2E8F0] bg-white text-[#64748B]'
                    }`}
                  >
                    {sub.name}
                  </button>
                );
              })}
            </div>
          </div>
        </form>
      </FormDrawer>

      {/* Send Password Reset Email Confirmation */}
      <ConfirmationDialog
        open={Boolean(resetTarget)}
        onOpenChange={(o) => !o && !sendingReset && setResetTarget(null)}
        title={`Send Password Reset Email?`}
        description={`Firebase Authentication will send a secure password reset link to ${resetTarget?.email ?? ''}.`}
        confirmLabel={sendingReset ? 'Sending...' : 'Send Reset Email'}
        onConfirm={() => {
          void handleSendResetEmail();
        }}
      />

      {/* Delete Teacher Confirmation */}
      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title={`Remove Teacher ${deleteTarget?.firstName ?? ''} ${deleteTarget?.lastName ?? ''}?`}
        description="This removes the teacher profile and portal access invite from Firestore."
        confirmLabel="Remove Teacher"
        destructive
        onConfirm={async () => {
          if (deleteTarget) {
            try {
              await deleteStaffMember(deleteTarget.id);
              toast.success(`Removed ${deleteTarget.firstName} ${deleteTarget.lastName}`);
            } catch (err) {
              toast.error(err instanceof Error ? err.message : 'Unable to remove teacher');
            }
          }
        }}
      />
    </div>
  );
}
