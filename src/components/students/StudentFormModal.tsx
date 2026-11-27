import * as React from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import { useErpStore } from '@/store/useErpStore';
import { ASSETS } from '@/data/defaults';
import {
  FIXED_DEFAULT_SECTIONS,
  getFixedClassOrder,
} from '@/data/fixedClasses';
import { getTodayIso } from '@/lib/dateUtils';
import { getEffectiveAssignedClassIds, isAdminRole } from '@/lib/permissions';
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

function splitFullName(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: '', lastName: '' };
  if (parts.length === 1) return { firstName: parts[0], lastName: '' };
  return {
    firstName: parts[0],
    lastName: parts.slice(1).join(' '),
  };
}

function getNextRollForClass(
  students: { id: string; classId: string; rollNo: number }[],
  classId: string,
  excludeStudentId?: string
): number {
  const maxRoll = students
    .filter((s) => s.classId === classId && s.id !== excludeStudentId)
    .reduce((max, s) => Math.max(max, Number(s.rollNo) || 0), 0);
  return maxRoll + 1;
}

function generateNextAdmissionNo(existingAdmissionNos: Set<string>): string {
  const year = getTodayIso().slice(0, 4);
  let counter = existingAdmissionNos.size + 1;
  while (counter < 99999) {
    const candidate = `GMA-${year}-${String(counter).padStart(3, '0')}`;
    if (!existingAdmissionNos.has(candidate.toLowerCase())) {
      return candidate;
    }
    counter++;
  }
  return `GMA-${year}-${Date.now().toString().slice(-4)}`;
}

export function StudentFormModal() {
  const open = useErpStore((s) => s.studentModalOpen);
  const editing = useErpStore((s) => s.editingStudent);
  const closeStudentModal = useErpStore((s) => s.closeStudentModal);

  const session = useErpStore((s) => s.session);
  const userRecord = useErpStore((s) => s.userRecord);
  const campuses = useErpStore((s) => s.campuses);
  const classes = useErpStore((s) => s.classes);
  const staff = useErpStore((s) => s.staff);
  const students = useErpStore((s) => s.students);
  const settings = useErpStore((s) => s.settings);

  const addStudent = useErpStore((s) => s.addStudent);
  const updateStudent = useErpStore((s) => s.updateStudent);

  const adminMode = isAdminRole(session.role);
  const assignedClassIds = React.useMemo(
    () => new Set(getEffectiveAssignedClassIds(userRecord, staff, classes)),
    [userRecord, staff, classes]
  );

  const availableClasses = React.useMemo(() => {
    return classes
      .filter((c) => adminMode || assignedClassIds.has(c.id))
      .sort((a, b) => getFixedClassOrder(a.id) - getFixedClassOrder(b.id));
  }, [classes, adminMode, assignedClassIds]);

  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [rollManuallyEdited, setRollManuallyEdited] = React.useState(false);
  const [feeManuallyEdited, setFeeManuallyEdited] = React.useState(false);

  const [form, setForm] = React.useState({
    fullName: '',
    fatherName: '',
    classId: '',
    rollNo: 1,
    contactPhone: '',
    admissionDate: getTodayIso(),
    monthlyFee: '',
    address: '',
  });

  React.useEffect(() => {
    if (!open) return;
    setFormError(null);
    setIsSubmitting(false);

    if (editing) {
      const cls = classes.find((c) => c.id === editing.classId);
      const effectiveFee =
        editing.monthlyFeeOverride ?? cls?.monthlyFee ?? settings.defaultMonthlyFee;
      setRollManuallyEdited(true);
      setFeeManuallyEdited(true);
      setForm({
        fullName: `${editing.firstName} ${editing.lastName}`.trim(),
        fatherName: editing.guardian.fatherName,
        classId: editing.classId,
        rollNo: editing.rollNo,
        contactPhone: editing.guardian.guardianPhone || editing.phone,
        admissionDate: editing.admissionDate || getTodayIso(),
        monthlyFee: String(effectiveFee),
        address: editing.guardian.address ?? '',
      });
    } else {
      const defaultCls = availableClasses[0] ?? classes[0];
      const defaultClassId = defaultCls?.id ?? '';
      const suggestedRoll = defaultClassId
        ? getNextRollForClass(students, defaultClassId)
        : 1;
      const defaultFee = defaultCls?.monthlyFee ?? settings.defaultMonthlyFee;
      setRollManuallyEdited(false);
      setFeeManuallyEdited(false);
      setForm({
        fullName: '',
        fatherName: '',
        classId: defaultClassId,
        rollNo: suggestedRoll,
        contactPhone: '',
        admissionDate: getTodayIso(),
        monthlyFee: String(defaultFee),
        address: '',
      });
    }
  }, [open, editing, availableClasses, classes, settings.defaultMonthlyFee, students]);

  const duplicateRollStudent = React.useMemo(() => {
    const parsedRoll = Number(form.rollNo);
    if (!form.classId || !parsedRoll || parsedRoll <= 0) return null;
    return (
      students.find(
        (s) =>
          s.id !== editing?.id &&
          s.classId === form.classId &&
          s.rollNo === parsedRoll
      ) ?? null
    );
  }, [students, form.classId, form.rollNo, editing?.id]);

  const handleClassChange = (nextClassId: string) => {
    const nextCls = classes.find((c) => c.id === nextClassId);
    const nextSuggestedRoll = getNextRollForClass(students, nextClassId, editing?.id);
    const nextFee = nextCls?.monthlyFee ?? settings.defaultMonthlyFee;

    setForm((prev) => ({
      ...prev,
      classId: nextClassId,
      rollNo: !editing && !rollManuallyEdited ? nextSuggestedRoll : prev.rollNo,
      monthlyFee: !editing && !feeManuallyEdited ? String(nextFee) : prev.monthlyFee,
    }));
  };

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const { firstName, lastName } = splitFullName(form.fullName);
    if (!firstName) {
      setFormError('Student Name is required.');
      return;
    }
    if (!form.fatherName.trim()) {
      setFormError('Father / Guardian Name is required.');
      return;
    }
    if (!form.classId) {
      setFormError('Please select a Class.');
      return;
    }

    const parsedRoll = Math.floor(Number(form.rollNo));
    if (!parsedRoll || parsedRoll < 1) {
      setFormError('Roll Number must be a positive number (1 or higher).');
      return;
    }
    if (duplicateRollStudent) {
      setFormError(
        `Roll No. ${parsedRoll} is already assigned to ${duplicateRollStudent.firstName} ${duplicateRollStudent.lastName} in this class.`
      );
      return;
    }

    if (!form.contactPhone.trim()) {
      setFormError('Contact Number is required.');
      return;
    }

    const cls = classes.find((c) => c.id === form.classId);
    const parsedFee = Number(form.monthlyFee);
    if (form.monthlyFee.trim() === '' || Number.isNaN(parsedFee) || parsedFee < 0) {
      setFormError('Monthly Fee must be 0 or greater.');
      return;
    }

    const targetCampusId = cls?.campusId ?? campuses[0]?.id ?? 'camp_main';
    const targetSectionId =
      FIXED_DEFAULT_SECTIONS.find((sec) => sec.classId === form.classId)?.id ?? '';
    const cleanPhone = form.contactPhone.trim();
    const cleanFather = form.fatherName.trim();
    const cleanAddress = form.address.trim();

    setIsSubmitting(true);
    try {
      if (editing) {
        await updateStudent(editing.id, {
          rollNo: parsedRoll,
          firstName,
          lastName,
          phone: cleanPhone,
          campusId: editing.campusId || targetCampusId,
          classId: form.classId,
          sectionId: targetSectionId || editing.sectionId,
          admissionDate: form.admissionDate || getTodayIso(),
          monthlyFeeOverride:
            cls && parsedFee === cls.monthlyFee ? undefined : parsedFee,
          guardian: {
            ...editing.guardian,
            fatherName: cleanFather,
            fatherPhone: cleanPhone,
            guardianName: cleanFather,
            guardianPhone: cleanPhone,
            emergencyContactName: cleanFather,
            emergencyContactPhone: cleanPhone,
            address: cleanAddress,
          },
        });
        toast.success(`Updated ${firstName}${lastName ? ` ${lastName}` : ''}`);
      } else {
        const existingAdmNos = new Set(
          students.map((s) => s.admissionNo.trim().toLowerCase())
        );
        const autoAdmissionNo = generateNextAdmissionNo(existingAdmNos);

        await addStudent(
          {
            academyId: 'acad_growmore',
            campusId: targetCampusId,
            admissionNo: autoAdmissionNo,
            rollNo: parsedRoll,
            firstName,
            lastName,
            photoUrl: ASSETS.studentBoyAvatar,
            gender: 'Male',
            dateOfBirth: '2012-01-01',
            bloodGroup: 'B+',
            phone: cleanPhone,
            email: '',
            classId: form.classId,
            sectionId: targetSectionId,
            groupId: cls?.groupIds?.[0] ?? 'grp_gen',
            admissionDate: form.admissionDate || getTodayIso(),
            status: 'active',
            academicStatus: 'good_standing',
            monthlyFeeOverride:
              cls && parsedFee === cls.monthlyFee ? undefined : parsedFee,
            discountPercent: 0,
            advanceBalance: 0,
            siblingIds: [],
            guardian: {
              fatherName: cleanFather,
              fatherPhone: cleanPhone,
              fatherCnic: '',
              fatherOccupation: 'Guardian',
              motherName: '',
              guardianName: cleanFather,
              guardianRelation: 'Father',
              guardianPhone: cleanPhone,
              emergencyContactName: cleanFather,
              emergencyContactPhone: cleanPhone,
              address: cleanAddress,
            },
          },
          {
            createInitialMonthlyBill: true,
            initialPreviousDue: 0,
          }
        );
        toast.success(`Added student ${firstName}${lastName ? ` ${lastName}` : ''}`);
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
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {editing
              ? `Edit Student — ${editing.firstName} ${editing.lastName}`.trim()
              : 'Add New Student'}
          </DialogTitle>
          <DialogDescription>
            Saved directly to Firebase Firestore and synced across Admin &amp; Teacher portals.
          </DialogDescription>
        </DialogHeader>

        {availableClasses.length === 0 && (
          <div className="flex items-start gap-2 rounded-lg border border-[#F59E0B]/40 bg-[#FFFBEB] p-2.5 text-xs text-[#92400E]">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#D97706]" />
            <span>
              No classes are assigned to your account yet. Ask the Super Admin to assign classes in Settings &rarr; Teacher Permissions.
            </span>
          </div>
        )}

        {formError && (
          <div className="flex items-start gap-2 rounded-lg border border-[#DC2626]/30 bg-[#FEF2F2] p-2.5 text-xs text-[#B91C1C]">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{formError}</span>
          </div>
        )}

        <form id="centered-student-modal-form" onSubmit={handleSaveStudent} className="space-y-3">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {/* 1. Student Name */}
            <div className="space-y-1">
              <Label htmlFor="modal-st-name" className="text-xs">Student Name *</Label>
              <Input
                id="modal-st-name"
                placeholder="e.g. Abdullah Khan"
                value={form.fullName}
                onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
                required
              />
            </div>

            {/* 2. Father / Guardian Name */}
            <div className="space-y-1">
              <Label htmlFor="modal-st-father" className="text-xs">Father / Guardian Name *</Label>
              <Input
                id="modal-st-father"
                placeholder="e.g. Muhammad Tariq"
                value={form.fatherName}
                onChange={(e) => setForm((f) => ({ ...f, fatherName: e.target.value }))}
                required
              />
            </div>

            {/* 3. Class & 4. Roll Number */}
            <div className="grid grid-cols-2 gap-2.5 sm:contents">
              <div className="space-y-1">
                <Label htmlFor="modal-st-cls" className="text-xs">Class *</Label>
                <Select
                  id="modal-st-cls"
                  value={form.classId}
                  onChange={(e) => handleClassChange(e.target.value)}
                  options={[
                    ...(availableClasses.length === 0
                      ? [{ value: '', label: 'No classes' }]
                      : []),
                    ...availableClasses.map((c) => ({
                      value: c.id,
                      label: c.name,
                    })),
                  ]}
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="modal-st-roll" className="text-xs">Roll Number *</Label>
                <Input
                  id="modal-st-roll"
                  type="number"
                  min={1}
                  value={form.rollNo}
                  onChange={(e) => {
                    setRollManuallyEdited(true);
                    setForm((f) => ({ ...f, rollNo: Number(e.target.value) }));
                  }}
                  required
                />
                {duplicateRollStudent && (
                  <p className="text-[11px] font-medium text-[#DC2626]">
                    Taken by {duplicateRollStudent.firstName} {duplicateRollStudent.lastName}
                  </p>
                )}
              </div>
            </div>

            {/* 5. Contact Number */}
            <div className="space-y-1">
              <Label htmlFor="modal-st-phone" className="text-xs">Contact Number *</Label>
              <Input
                id="modal-st-phone"
                placeholder="0300-0000000"
                value={form.contactPhone}
                onChange={(e) => setForm((f) => ({ ...f, contactPhone: e.target.value }))}
                required
              />
            </div>

            {/* 6. Admission Date */}
            <div className="space-y-1">
              <Label htmlFor="modal-st-admdate" className="text-xs">Admission Date *</Label>
              <Input
                id="modal-st-admdate"
                type="date"
                value={form.admissionDate}
                onChange={(e) => setForm((f) => ({ ...f, admissionDate: e.target.value }))}
                required
              />
            </div>

            {/* 7. Monthly Fee */}
            <div className="space-y-1">
              <Label htmlFor="modal-st-fee" className="text-xs">Monthly Fee ({settings.currencySymbol}) *</Label>
              <Input
                id="modal-st-fee"
                type="number"
                min={0}
                value={form.monthlyFee}
                onChange={(e) => {
                  setFeeManuallyEdited(true);
                  setForm((f) => ({ ...f, monthlyFee: e.target.value }));
                }}
                required
              />
            </div>

            {/* 8. Optional Address */}
            <div className="space-y-1">
              <Label htmlFor="modal-st-addr" className="text-xs">Address (Optional)</Label>
              <Input
                id="modal-st-addr"
                placeholder="House, Street, City"
                value={form.address}
                onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
              />
            </div>
          </div>

          <DialogFooter className="border-t border-slate-200 pt-3">
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={closeStudentModal}
              className="w-full sm:w-auto"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={isSubmitting || availableClasses.length === 0 || Boolean(duplicateRollStudent)}
              className="w-full sm:w-auto"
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
