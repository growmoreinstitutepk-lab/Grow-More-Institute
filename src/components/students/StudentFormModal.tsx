import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, Loader2, Sparkles } from 'lucide-react';
import { useErpStore } from '@/store/useErpStore';
import { ASSETS } from '@/data/defaults';
import { getTodayIso } from '@/lib/dateUtils';
import { isAdminRole } from '@/lib/permissions';
import type { StudentStatus } from '@/types/erp';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { toast } from 'sonner';

const PHOTO_PRESETS = [
  { label: 'Boy Avatar', url: ASSETS.studentBoyAvatar },
  { label: 'Girl / Female Avatar', url: ASSETS.teacherFemaleAvatar },
  { label: 'Classic Portrait', url: ASSETS.principalAvatar },
];

export function StudentFormModal() {
  const navigate = useNavigate();

  const open = useErpStore((s) => s.studentModalOpen);
  const editing = useErpStore((s) => s.editingStudent);
  const closeStudentModal = useErpStore((s) => s.closeStudentModal);

  const session = useErpStore((s) => s.session);
  const selectedCampusId = useErpStore((s) => s.selectedCampusId);
  const campuses = useErpStore((s) => s.campuses);
  const classes = useErpStore((s) => s.classes);
  const sections = useErpStore((s) => s.sections);
  const groups = useErpStore((s) => s.groups);
  const staff = useErpStore((s) => s.staff);
  const students = useErpStore((s) => s.students);
  const settings = useErpStore((s) => s.settings);

  const addStudent = useErpStore((s) => s.addStudent);
  const updateStudent = useErpStore((s) => s.updateStudent);
  const createStarterClasses = useErpStore((s) => s.createStarterClasses);

  const adminMode = isAdminRole(session.role);
  const teacherRecord = staff.find((m) => m.id === session.linkedTeacherId);
  const assignedClassIds = React.useMemo(
    () => new Set(teacherRecord?.assignedClassIds ?? []),
    [teacherRecord]
  );

  const availableClasses = React.useMemo(() => {
    return classes.filter((c) => {
      if (!adminMode && !assignedClassIds.has(c.id)) return false;
      if (selectedCampusId !== 'all' && c.campusId !== selectedCampusId) return false;
      return true;
    });
  }, [classes, adminMode, assignedClassIds, selectedCampusId]);

  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [creatingStarter, setCreatingStarter] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  const [form, setForm] = React.useState({
    admissionNo: '',
    rollNo: 0,
    firstName: '',
    lastName: '',
    photoUrl: ASSETS.studentBoyAvatar,
    gender: 'Male' as 'Male' | 'Female',
    dateOfBirth: '2011-05-10',
    bloodGroup: 'B+',
    phone: '',
    email: '',
    campusId: 'camp_main',
    classId: '',
    sectionId: '',
    groupId: 'grp_bio',
    admissionDate: getTodayIso(),
    status: 'active' as StudentStatus,
    monthlyFeeOverride: '',
    discountPercent: 0,
    initialPreviousDue: 0,
    fatherName: '',
    fatherPhone: '',
    address: '',
  });

  // Populate form whenever modal opens or editing target changes
  React.useEffect(() => {
    if (!open) return;
    setFormError(null);
    setIsSubmitting(false);

    if (editing) {
      setForm({
        admissionNo: editing.admissionNo,
        rollNo: editing.rollNo,
        firstName: editing.firstName,
        lastName: editing.lastName,
        photoUrl: editing.photoUrl,
        gender: editing.gender,
        dateOfBirth: editing.dateOfBirth,
        bloodGroup: editing.bloodGroup,
        phone: editing.phone,
        email: editing.email ?? '',
        campusId: editing.campusId,
        classId: editing.classId,
        sectionId: editing.sectionId,
        groupId: editing.groupId,
        admissionDate: editing.admissionDate,
        status: editing.status,
        monthlyFeeOverride: editing.monthlyFeeOverride ? String(editing.monthlyFeeOverride) : '',
        discountPercent: editing.discountPercent,
        initialPreviousDue: 0,
        fatherName: editing.guardian.fatherName,
        fatherPhone: editing.guardian.fatherPhone,
        address: editing.guardian.address,
      });
    } else {
      const today = getTodayIso();
      const year = today.slice(0, 4);
      const nextNum = String(students.length + 1).padStart(3, '0');
      const defaultCls = availableClasses[0] ?? classes[0];
      const defaultSec = sections.find((sc) => sc.classId === defaultCls?.id);
      setForm({
        admissionNo: `AMA-${year}-${nextNum}`,
        rollNo: 0,
        firstName: '',
        lastName: '',
        photoUrl: ASSETS.studentBoyAvatar,
        gender: 'Male',
        dateOfBirth: '2011-05-10',
        bloodGroup: 'B+',
        phone: '',
        email: '',
        campusId: defaultCls?.campusId ?? campuses[0]?.id ?? 'camp_main',
        classId: defaultCls?.id ?? '',
        sectionId: defaultSec?.id ?? '',
        groupId: defaultCls?.groupIds[0] ?? groups[0]?.id ?? 'grp_bio',
        admissionDate: today,
        status: 'active',
        monthlyFeeOverride: '',
        discountPercent: 0,
        initialPreviousDue: 0,
        fatherName: '',
        fatherPhone: '',
        address: '',
      });
    }
  }, [open, editing, students.length, availableClasses, classes, sections, groups, campuses]);

  // Auto-select newly created classes if user creates starter classes inside modal
  React.useEffect(() => {
    if (!open || editing || form.classId || availableClasses.length === 0) return;
    const defaultCls = availableClasses[0];
    const defaultSec = sections.find((sc) => sc.classId === defaultCls.id);
    setForm((f) => ({
      ...f,
      campusId: defaultCls.campusId,
      classId: defaultCls.id,
      sectionId: defaultSec?.id ?? '',
      groupId: defaultCls.groupIds[0] ?? groups[0]?.id ?? 'grp_bio',
    }));
  }, [open, editing, form.classId, availableClasses, sections, groups]);

  const availableFormSections = sections.filter((sec) => sec.classId === form.classId);

  const handleQuickStarterClasses = async () => {
    setCreatingStarter(true);
    setFormError(null);
    try {
      await createStarterClasses();
      toast.success('Created starter Class 9 & Class 10 with Section A');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to create starter classes.';
      setFormError(msg);
      toast.error(msg);
    } finally {
      setCreatingStarter(false);
    }
  };

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!form.firstName.trim() || !form.fatherName.trim()) {
      setFormError('Student first name and father/guardian name are required.');
      return;
    }
    if (!form.fatherPhone.trim() && !form.phone.trim()) {
      setFormError('Please provide a guardian or student contact phone number.');
      return;
    }
    if (!form.classId) {
      setFormError('Please select or create a Class before saving the student.');
      return;
    }

    const normalizedAdmission = form.admissionNo.trim().toLowerCase();
    if (normalizedAdmission) {
      const dupAdmission = students.find(
        (s) =>
          s.id !== editing?.id &&
          s.admissionNo.trim().toLowerCase() === normalizedAdmission
      );
      if (dupAdmission) {
        setFormError(
          `Admission No. "${form.admissionNo.trim()}" is already assigned to ${dupAdmission.firstName} ${dupAdmission.lastName}.`
        );
        return;
      }
    }

    const parsedRoll = Number(form.rollNo) || 0;
    if (parsedRoll > 0) {
      const duplicate = students.find(
        (s) =>
          s.id !== editing?.id &&
          s.classId === form.classId &&
          s.sectionId === form.sectionId &&
          s.rollNo === parsedRoll
      );
      if (duplicate) {
        setFormError(
          `Roll #${parsedRoll} is already assigned to ${duplicate.firstName} ${duplicate.lastName} in this section.`
        );
        return;
      }
    }

    const monthlyOverrideNum = form.monthlyFeeOverride.trim()
      ? Number(form.monthlyFeeOverride)
      : undefined;

    setIsSubmitting(true);
    try {
      if (editing) {
        await updateStudent(editing.id, {
          admissionNo: form.admissionNo.trim(),
          rollNo: parsedRoll || editing.rollNo,
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          photoUrl: form.photoUrl || editing.photoUrl,
          gender: form.gender,
          dateOfBirth: form.dateOfBirth,
          bloodGroup: form.bloodGroup,
          phone: form.phone.trim() || form.fatherPhone.trim(),
          email: form.email.trim(),
          campusId: form.campusId,
          classId: form.classId,
          sectionId: form.sectionId,
          groupId: form.groupId,
          admissionDate: form.admissionDate,
          status: form.status,
          monthlyFeeOverride: monthlyOverrideNum,
          discountPercent: Number(form.discountPercent) || 0,
          guardian: {
            ...editing.guardian,
            fatherName: form.fatherName.trim(),
            fatherPhone: form.fatherPhone.trim() || form.phone.trim(),
            guardianName: form.fatherName.trim(),
            guardianPhone: form.fatherPhone.trim() || form.phone.trim(),
            emergencyContactPhone: form.fatherPhone.trim() || form.phone.trim(),
            address: form.address.trim(),
          },
        });
        toast.success(`Updated ${form.firstName.trim()} ${form.lastName.trim()}`.trim());
      } else {
        await addStudent(
          {
            academyId: 'acad_almiftah',
            campusId: form.campusId,
            admissionNo: form.admissionNo.trim(),
            rollNo: parsedRoll,
            firstName: form.firstName.trim(),
            lastName: form.lastName.trim(),
            photoUrl:
              form.photoUrl ||
              (form.gender === 'Female' ? ASSETS.teacherFemaleAvatar : ASSETS.studentBoyAvatar),
            gender: form.gender,
            dateOfBirth: form.dateOfBirth,
            bloodGroup: form.bloodGroup,
            phone: form.phone.trim() || form.fatherPhone.trim(),
            email: form.email.trim(),
            classId: form.classId,
            sectionId: form.sectionId,
            groupId: form.groupId,
            admissionDate: form.admissionDate,
            status: form.status,
            academicStatus: 'good_standing',
            monthlyFeeOverride: monthlyOverrideNum,
            discountPercent: Number(form.discountPercent) || 0,
            advanceBalance: 0,
            siblingIds: [],
            guardian: {
              fatherName: form.fatherName.trim(),
              fatherPhone: form.fatherPhone.trim() || form.phone.trim(),
              fatherCnic: '',
              fatherOccupation: 'Guardian',
              motherName: '',
              guardianName: form.fatherName.trim(),
              guardianRelation: 'Father',
              guardianPhone: form.fatherPhone.trim() || form.phone.trim(),
              emergencyContactName: form.fatherName.trim(),
              emergencyContactPhone: form.fatherPhone.trim() || form.phone.trim(),
              address: form.address.trim(),
            },
          },
          {
            createInitialMonthlyBill: true,
            initialPreviousDue: Number(form.initialPreviousDue) || 0,
          }
        );
        toast.success(`Added student ${form.firstName.trim()} ${form.lastName.trim()}`.trim());
      }
      closeStudentModal();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save student record.';
      setFormError(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !isSubmitting) closeStudentModal();
      }}
    >
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {editing
              ? `Edit Student — ${editing.firstName} ${editing.lastName}`
              : 'Add New Student'}
          </DialogTitle>
          <DialogDescription>
            Saved directly to Firebase Firestore. Roll numbers must be unique within the selected Class &amp; Section.
          </DialogDescription>
        </DialogHeader>

        {availableClasses.length === 0 && (
          <div className="rounded-xl border border-[#F59E0B]/40 bg-[#FFFBEB] p-3.5 text-xs text-[#92400E] space-y-2.5">
            <div className="flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#D97706]" />
              <div>
                <p className="font-semibold">No Classes Configured Yet</p>
                <p className="mt-0.5">
                  Create classes and sections before enrolling students.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {adminMode && (
                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  disabled={creatingStarter}
                  onClick={handleQuickStarterClasses}
                >
                  {creatingStarter ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  Create Starter Classes (Class 9 &amp; 10)
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  closeStudentModal();
                  navigate('/settings');
                }}
              >
                Open Settings
              </Button>
            </div>
          </div>
        )}

        {formError && (
          <div className="flex items-start gap-2 rounded-xl border border-[#DC2626]/30 bg-[#FEF2F2] p-3 text-xs text-[#B91C1C]">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{formError}</span>
          </div>
        )}

        <form id="centered-student-modal-form" onSubmit={handleSaveStudent} className="space-y-4">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="modal-st-adm">Admission No</Label>
              <Input
                id="modal-st-adm"
                value={form.admissionNo}
                onChange={(e) => setForm((f) => ({ ...f, admissionNo: e.target.value }))}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="modal-st-roll">Roll Number (0 = Auto)</Label>
              <Input
                id="modal-st-roll"
                type="number"
                min={0}
                value={form.rollNo}
                onChange={(e) => setForm((f) => ({ ...f, rollNo: Number(e.target.value) }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="modal-st-fn">First Name *</Label>
              <Input
                id="modal-st-fn"
                placeholder="e.g. Abdullah"
                value={form.firstName}
                onChange={(e) => setForm((f) => ({ ...f, firstName: e.target.value }))}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="modal-st-ln">Last Name</Label>
              <Input
                id="modal-st-ln"
                placeholder="e.g. Khan"
                value={form.lastName}
                onChange={(e) => setForm((f) => ({ ...f, lastName: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="modal-st-gen">Gender</Label>
              <Select
                id="modal-st-gen"
                value={form.gender}
                onChange={(e) => {
                  const g = e.target.value as 'Male' | 'Female';
                  setForm((f) => ({
                    ...f,
                    gender: g,
                    photoUrl: g === 'Female' ? ASSETS.teacherFemaleAvatar : ASSETS.studentBoyAvatar,
                  }));
                }}
                options={[
                  { value: 'Male', label: 'Male' },
                  { value: 'Female', label: 'Female' },
                ]}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="modal-st-dob">Date of Birth</Label>
              <Input
                id="modal-st-dob"
                type="date"
                value={form.dateOfBirth}
                onChange={(e) => setForm((f) => ({ ...f, dateOfBirth: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="modal-st-cls">Class *</Label>
              <Select
                id="modal-st-cls"
                value={form.classId}
                onChange={(e) => {
                  const nextClsId = e.target.value;
                  const clsObj = classes.find((c) => c.id === nextClsId);
                  const firstSec = sections.find((sc) => sc.classId === nextClsId)?.id ?? '';
                  setForm((f) => ({
                    ...f,
                    classId: nextClsId,
                    campusId: clsObj?.campusId ?? f.campusId,
                    sectionId: firstSec,
                  }));
                }}
                options={[
                  ...(availableClasses.length === 0
                    ? [{ value: '', label: 'No classes configured' }]
                    : []),
                  ...availableClasses.map((c) => ({
                    value: c.id,
                    label: `${c.name} (${campuses.find((cp) => cp.id === c.campusId)?.code ?? 'MAIN'})`,
                  })),
                ]}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="modal-st-sec">Section</Label>
              <Select
                id="modal-st-sec"
                value={form.sectionId}
                onChange={(e) => setForm((f) => ({ ...f, sectionId: e.target.value }))}
                options={[
                  ...(availableFormSections.length === 0
                    ? [{ value: '', label: 'Default / No section' }]
                    : []),
                  ...availableFormSections.map((s) => ({ value: s.id, label: s.name })),
                ]}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="modal-st-father">Father / Guardian Name *</Label>
              <Input
                id="modal-st-father"
                placeholder="e.g. Muhammad Tariq"
                value={form.fatherName}
                onChange={(e) => setForm((f) => ({ ...f, fatherName: e.target.value }))}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="modal-st-fphone">Guardian Phone *</Label>
              <Input
                id="modal-st-fphone"
                placeholder="+92 300 0000000"
                value={form.fatherPhone}
                onChange={(e) => setForm((f) => ({ ...f, fatherPhone: e.target.value }))}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="modal-st-phone">Student Phone (Optional)</Label>
              <Input
                id="modal-st-phone"
                placeholder="+92 300 0000000"
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="modal-st-admdate">Admission Date</Label>
              <Input
                id="modal-st-admdate"
                type="date"
                value={form.admissionDate}
                onChange={(e) => setForm((f) => ({ ...f, admissionDate: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="modal-st-fee">Monthly Fee Override ({settings.currencySymbol})</Label>
              <Input
                id="modal-st-fee"
                type="number"
                min={0}
                placeholder="Use class default"
                value={form.monthlyFeeOverride}
                onChange={(e) => setForm((f) => ({ ...f, monthlyFeeOverride: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="modal-st-disc">Fee Discount (%)</Label>
              <Input
                id="modal-st-disc"
                type="number"
                min={0}
                max={settings.maxDiscountPercent}
                value={form.discountPercent}
                onChange={(e) => setForm((f) => ({ ...f, discountPercent: Number(e.target.value) }))}
              />
            </div>
            {!editing && (
              <div className="space-y-1.5">
                <Label htmlFor="modal-st-prevdue">Initial Previous Dues (Optional)</Label>
                <Input
                  id="modal-st-prevdue"
                  type="number"
                  min={0}
                  value={form.initialPreviousDue}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, initialPreviousDue: Number(e.target.value) }))
                  }
                />
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="modal-st-status">Student Status</Label>
              <Select
                id="modal-st-status"
                value={form.status}
                onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as StudentStatus }))}
                options={[
                  { value: 'active', label: 'Active' },
                  { value: 'inactive', label: 'Inactive' },
                  { value: 'archived', label: 'Archived' },
                ]}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="modal-st-photo">Avatar Preset / Photo URL</Label>
              <div className="flex flex-wrap gap-2">
                {PHOTO_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, photoUrl: p.url }))}
                    className={`rounded-lg border px-2.5 py-1 text-xs cursor-pointer ${
                      form.photoUrl === p.url
                        ? 'border-[#5B55F4] bg-[#EEF2FF] font-semibold text-[#25205B]'
                        : 'border-[#E2E8F0] text-[#64748B]'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <Input
                id="modal-st-photo"
                value={form.photoUrl}
                onChange={(e) => setForm((f) => ({ ...f, photoUrl: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="modal-st-addr">Residential Address</Label>
              <Input
                id="modal-st-addr"
                placeholder="House, Street, City"
                value={form.address}
                onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
              />
            </div>
          </div>

          <DialogFooter className="border-t border-[#E2E8F0] pt-4">
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={closeStudentModal}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={isSubmitting || availableClasses.length === 0}
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {editing ? 'Update Student' : 'Save Student'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
