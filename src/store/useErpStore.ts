import { create } from 'zustand';
import {
  createCleanAcademyState,
  DEFAULT_ACADEMIC_YEARS,
  DEFAULT_CAMPUSES,
  DEFAULT_GROUPS,
  DEFAULT_SETTINGS,
  DEFAULT_SUBJECTS,
  type ErpAppState,
} from '@/data/defaults';
import {
  FIXED_CLASSES,
  FIXED_DEFAULT_SECTIONS,
  mergeFixedClassesWithFeeOverrides,
  normalizeClassIdList,
  resolveFixedClassId,
} from '@/data/fixedClasses';
import {
  createFeeLedgerEntryInFirestore,
  deleteComplaintFromFirestore,
  deleteNoticeFromFirestore,
  deleteStudentInFirestore,
  deleteTeacherAndInviteFromFirestore,
  isSuperAdminRecord,
  normalizeBrandingFields,
  recordFeePaymentTransaction,
  reverseLedgerEntryTransaction,
  saveAttendanceBatchToFirestore,
  saveComplaintToFirestore,
  saveNoticeToFirestore,
  saveSettingsToFirestore,
  saveStudentWithInitialEntriesToFirestore,
  saveTeacherAndInviteToFirestore,
  sendFirebasePasswordReset,
  syncTeacherStatusAndInviteInFirestore,
  updateStudentInFirestore,
  updateTeacherUserClassAccessInFirestore,
  writeAuditLogToFirestore,
  type FirestoreUserRecord,
  type PublicBrandingDocument,
  type SettingsDocument,
} from '@/services/firestoreErp';
import { isAdminRole } from '@/lib/permissions';
import { getCurrentMonthIso, getMonthLabel, getTodayIso } from '@/lib/dateUtils';
import { generateId } from '@/lib/utils';
import type {
  AcademicClass,
  AcademicYear,
  AcademySettings,
  AttendanceStatus,
  AuditLog,
  AuthSession,
  Campus,
  ClassSection,
  DisciplineRecord,
  FeeLedgerEntry,
  NoticeMessage,
  PaymentMethod,
  StaffMember,
  Student,
  StudentAttendanceRecord,
  StudentStatus,
  UserRole,
} from '@/types/erp';

interface AuthAndUiState {
  authReady: boolean;
  isAuthenticated: boolean;
  authError: string | null;
  userRecord: FirestoreUserRecord | null;
  allUsers: FirestoreUserRecord[];
  rawStoredClasses: AcademicClass[];
  dataLoaded: boolean;
  studentModalOpen: boolean;
  editingStudent: Student | null;
}

interface ErpActions {
  // Firebase session & hydration
  setAuthLoading: () => void;
  setAuthUser: (session: AuthSession, userRecord: FirestoreUserRecord) => void;
  setUserRecord: (userRecord: FirestoreUserRecord) => void;
  setAllUsers: (allUsers: FirestoreUserRecord[]) => void;
  clearAuthUser: (errorMsg?: string | null) => void;
  hydratePublicBranding: (docData: PublicBrandingDocument | null) => void;
  hydrateSettingsFromFirestore: (docData: SettingsDocument | null) => void;
  setCollectionData: (
    patch: Partial<
      Pick<
        ErpAppState,
        | 'students'
        | 'staff'
        | 'studentAttendance'
        | 'feeLedger'
        | 'disciplineRecords'
        | 'notices'
        | 'auditLogs'
      >
    >
  ) => void;
  setDataLoaded: (loaded: boolean) => void;

  // Centered Add/Edit Student modal triggers
  openAddStudentModal: () => void;
  openEditStudentModal: (student: Student) => void;
  closeStudentModal: () => void;

  // Workspace context
  switchRole: (role: UserRole) => void;
  setSelectedCampusId: (campusId: string) => void;
  setSelectedAcademyId: (academyId: string) => void;
  logAudit: (module: string, action: string, target: string) => void;

  // Student CRUD
  addStudent: (
    student: Omit<Student, 'id' | 'activityHistory' | 'documents'>,
    options?: { createInitialMonthlyBill?: boolean; initialPreviousDue?: number }
  ) => Promise<Student>;
  updateStudent: (id: string, patch: Partial<Student>) => Promise<void>;
  deleteStudent: (id: string) => Promise<void>;
  setStudentStatus: (id: string, status: StudentStatus) => Promise<void>;

  // Academics & Settings
  addCampus: (campus: Omit<Campus, 'id'>) => Promise<void>;
  updateCampus: (id: string, patch: Partial<Campus>) => Promise<void>;
  addAcademicYear: (yr: Omit<AcademicYear, 'id'>) => Promise<void>;
  setCurrentAcademicYear: (id: string) => Promise<void>;
  addClass: (cls: Omit<AcademicClass, 'id'>) => Promise<void>;
  updateClass: (id: string, patch: Partial<AcademicClass>) => Promise<void>;
  deleteClass: (id: string) => Promise<void>;
  addSection: (sec: Omit<ClassSection, 'id'>) => Promise<void>;
  deleteSection: (id: string) => Promise<void>;
  createStarterClasses: () => Promise<void>;
  updateSettings: (patch: Partial<AcademySettings>) => Promise<void>;
  updateTeacherPermissions: (
    patch: Partial<AcademySettings['teacherPermissions']>
  ) => Promise<void>;

  // Attendance
  markStudentAttendance: (
    records: {
      studentId: string;
      campusId: string;
      classId: string;
      sectionId: string;
      date: string;
      status: AttendanceStatus;
      remarks?: string;
    }[]
  ) => Promise<void>;

  // Fee Management & Cash Desk
  recordFeePayment: (params: {
    studentId: string;
    campusId: string;
    amount: number;
    method: PaymentMethod;
    description: string;
    paymentDate?: string;
    remarks?: string;
    transactionRef?: string;
    billingMonth?: string;
    applyAdvanceAmount?: number;
    addExcessToAdvance?: number;
  }) => Promise<FeeLedgerEntry>;
  recordWaiverOrDiscount: (params: {
    studentId: string;
    campusId: string;
    type: 'waiver' | 'discount';
    amount: number;
    description: string;
  }) => Promise<FeeLedgerEntry>;
  addFeeCharge: (params: {
    studentId: string;
    campusId: string;
    type:
      | 'monthly_tuition'
      | 'admission_fee'
      | 'test_session_fee'
      | 'special_charge'
      | 'previous_due';
    amount: number;
    billingMonth: string;
    description: string;
  }) => Promise<FeeLedgerEntry>;
  reverseLedgerEntry: (entryId: string, reason: string) => Promise<void>;

  // Teachers & Access
  updateTeacherClassAccess: (uid: string, assignedClassIds: string[]) => Promise<void>;
  addStaffMember: (
    member: Omit<StaffMember, 'id' | 'evaluations'>,
    initialPassword?: string
  ) => Promise<{ member: StaffMember; authCreated: boolean; authNote?: string }>;
  updateStaffMember: (id: string, patch: Partial<StaffMember>) => Promise<void>;
  deleteStaffMember: (id: string) => Promise<void>;
  sendTeacherPasswordResetEmail: (email: string) => Promise<void>;

  // Complaints & Notices
  addDisciplineRecord: (rec: Omit<DisciplineRecord, 'id'>) => Promise<void>;
  updateDisciplineStatus: (id: string, status: DisciplineRecord['status']) => Promise<void>;
  updateComplaint: (id: string, patch: Partial<DisciplineRecord>) => Promise<void>;
  deleteComplaint: (id: string) => Promise<void>;
  addNotice: (notice: Omit<NoticeMessage, 'id' | 'createdAt'>) => Promise<void>;
  deleteNotice: (id: string) => Promise<void>;
}

export type ErpStore = ErpAppState & AuthAndUiState & ErpActions;

function buildSettingsPayload(state: ErpStore): SettingsDocument {
  return {
    ...state.settings,
    campuses: state.campuses,
    classes: state.classes,
    sections: state.sections,
    subjects: state.subjects,
    groups: state.groups,
    academicYears: state.academicYears,
  };
}

export const useErpStore = create<ErpStore>()((set, get) => ({
  ...createCleanAcademyState(),
  authReady: false,
  isAuthenticated: false,
  authError: null,
  userRecord: null,
  allUsers: [],
  rawStoredClasses: [],
  dataLoaded: false,
  studentModalOpen: false,
  editingStudent: null,

  setAuthLoading: () => set({ authReady: false, authError: null }),

  setAuthUser: (session, userRecord) =>
    set({
      authReady: true,
      isAuthenticated: true,
      authError: null,
      session,
      userRecord,
      selectedCampusId: isAdminRole(session.role) ? 'all' : session.campusId || 'camp_main',
    }),

  setUserRecord: (userRecord) =>
    set((state) => ({
      userRecord,
      session: {
        ...state.session,
        name: userRecord.name || state.session.name,
        role: isSuperAdminRecord(userRecord) ? state.session.role : 'teacher',
        linkedTeacherId: userRecord.linkedTeacherId,
      },
    })),

  setAllUsers: (allUsers) => set({ allUsers }),

  clearAuthUser: (errorMsg = null) =>
    set((state) => ({
      ...createCleanAcademyState(),
      settings: {
        ...DEFAULT_SETTINGS,
        academyName: state.settings.academyName || DEFAULT_SETTINGS.academyName,
        tagline: state.settings.tagline || DEFAULT_SETTINGS.tagline,
        logoUrl:
          state.settings.logoUrl !== undefined ? state.settings.logoUrl : DEFAULT_SETTINGS.logoUrl,
        themeAccent: state.settings.themeAccent || DEFAULT_SETTINGS.themeAccent,
        brandingCustomized: state.settings.brandingCustomized,
      },
      authReady: true,
      isAuthenticated: false,
      authError: errorMsg,
      userRecord: null,
      allUsers: [],
      rawStoredClasses: [],
      dataLoaded: false,
      studentModalOpen: false,
      editingStudent: null,
    })),

  hydratePublicBranding: (docData) => {
    if (!docData) return;
    const normalized = normalizeBrandingFields(docData);
    set((state) => ({
      settings: {
        ...state.settings,
        academyName: normalized.academyName || state.settings.academyName,
        tagline: normalized.tagline !== undefined ? normalized.tagline : state.settings.tagline,
        logoUrl: normalized.logoUrl !== undefined ? normalized.logoUrl : state.settings.logoUrl,
        themeAccent: normalized.themeAccent ?? state.settings.themeAccent,
        brandingCustomized:
          normalized.brandingCustomized ?? state.settings.brandingCustomized,
      },
    }));
  },

  hydrateSettingsFromFirestore: (docData) => {
    if (!docData) return;
    const {
      campuses,
      classes,
      sections: _ignoredSections,
      subjects,
      groups,
      academicYears,
      ...rawAcademySettings
    } = docData;
    const academySettings = normalizeBrandingFields(rawAcademySettings);
    const mergedFixed = mergeFixedClassesWithFeeOverrides(classes);

    set((state) => ({
      settings: {
        ...DEFAULT_SETTINGS,
        ...academySettings,
        teacherPermissions: {
          ...DEFAULT_SETTINGS.teacherPermissions,
          ...(academySettings.teacherPermissions ?? {}),
        },
        totmWeights: {
          ...DEFAULT_SETTINGS.totmWeights,
          ...(academySettings.totmWeights ?? {}),
        },
        notifications: {
          ...DEFAULT_SETTINGS.notifications,
          ...(academySettings.notifications ?? {}),
        },
      },
      campuses: campuses && campuses.length > 0 ? campuses : state.campuses.length > 0 ? state.campuses : DEFAULT_CAMPUSES,
      rawStoredClasses: classes ?? state.rawStoredClasses,
      classes: mergedFixed,
      sections: FIXED_DEFAULT_SECTIONS,
      subjects: subjects && subjects.length > 0 ? subjects : DEFAULT_SUBJECTS,
      groups: groups && groups.length > 0 ? groups : DEFAULT_GROUPS,
      academicYears:
        academicYears && academicYears.length > 0 ? academicYears : DEFAULT_ACADEMIC_YEARS,
    }));
  },

  setCollectionData: (patch) =>
    set((state) => {
      const legacyClasses = state.rawStoredClasses;
      const nextPatch = { ...patch };

      if (nextPatch.students) {
        nextPatch.students = nextPatch.students.map((stu) => {
          const resolvedClassId = resolveFixedClassId(stu.classId, legacyClasses);
          const defaultSection =
            FIXED_DEFAULT_SECTIONS.find((sec) => sec.classId === resolvedClassId)?.id ??
            stu.sectionId ??
            '';
          return resolvedClassId === stu.classId
            ? stu
            : { ...stu, classId: resolvedClassId, sectionId: defaultSection };
        });
      }

      if (nextPatch.studentAttendance) {
        nextPatch.studentAttendance = nextPatch.studentAttendance.map((att) => {
          const resolvedClassId = resolveFixedClassId(att.classId, legacyClasses);
          return resolvedClassId === att.classId ? att : { ...att, classId: resolvedClassId };
        });
      }

      if (nextPatch.feeLedger) {
        nextPatch.feeLedger = nextPatch.feeLedger.map((entry) => {
          if (!entry.classId) return entry;
          const resolvedClassId = resolveFixedClassId(entry.classId, legacyClasses);
          return resolvedClassId === entry.classId ? entry : { ...entry, classId: resolvedClassId };
        });
      }

      if (nextPatch.disciplineRecords) {
        nextPatch.disciplineRecords = nextPatch.disciplineRecords.map((rec) => {
          if (!rec.classId) return rec;
          const resolvedClassId = resolveFixedClassId(rec.classId, legacyClasses);
          return resolvedClassId === rec.classId ? rec : { ...rec, classId: resolvedClassId };
        });
      }

      if (nextPatch.staff) {
        nextPatch.staff = nextPatch.staff.map((m) => ({
          ...m,
          assignedClassIds: normalizeClassIdList(m.assignedClassIds, legacyClasses),
        }));
      }

      return nextPatch;
    }),
  setDataLoaded: (loaded) => set({ dataLoaded: loaded }),

  openAddStudentModal: () => set({ editingStudent: null, studentModalOpen: true }),
  openEditStudentModal: (student) => set({ editingStudent: student, studentModalOpen: true }),
  closeStudentModal: () => set({ studentModalOpen: false, editingStudent: null }),

  switchRole: (role) => {
    const { userRecord } = get();
    // Only the verified Super Admin account can preview Teacher view; teachers cannot escalate
    if (!isSuperAdminRecord(userRecord)) return;
    set((state) => ({
      session: {
        ...state.session,
        role: role === 'teacher' ? 'teacher' : 'super_admin',
      },
    }));
  },

  setSelectedCampusId: (campusId) => set({ selectedCampusId: campusId }),
  setSelectedAcademyId: (academyId) => set({ selectedAcademyId: academyId }),

  logAudit: (module, action, target) => {
    const { session, userRecord } = get();
    if (!userRecord) return;
    const entry: AuditLog = {
      id: generateId('aud'),
      timestamp: new Date().toISOString().slice(0, 16).replace('T', ' '),
      actorName: session.name || session.email,
      actorRole: session.role,
      module,
      action,
      target,
      academyId: get().selectedAcademyId,
    };
    set((state) => ({
      auditLogs: [entry, ...state.auditLogs.slice(0, 49)],
    }));
    void writeAuditLogToFirestore(entry);
  },

  addStudent: async (data, options) => {
    const { students, classes, rawStoredClasses, session, settings } = get();
    const resolvedClassId = resolveFixedClassId(data.classId, rawStoredClasses);
    const resolvedSectionId =
      FIXED_DEFAULT_SECTIONS.find((sec) => sec.classId === resolvedClassId)?.id ??
      data.sectionId ??
      '';

    const classmates = students.filter((s) => s.classId === resolvedClassId);
    if (data.rollNo && data.rollNo > 0 && classmates.some((c) => c.rollNo === data.rollNo)) {
      throw new Error(`Roll No. ${data.rollNo} is already assigned in this class.`);
    }
    const nextRoll =
      data.rollNo && data.rollNo > 0
        ? data.rollNo
        : classmates.reduce((max, s) => Math.max(max, s.rollNo), 0) + 1;

    const today = getTodayIso();
    const currentMonth = getCurrentMonthIso();

    const newStudent: Student = {
      ...data,
      classId: resolvedClassId,
      sectionId: resolvedSectionId,
      id: generateId('stu'),
      rollNo: nextRoll,
      documents: [],
      activityHistory: [
        {
          id: generateId('act'),
          date: today,
          category: 'admission',
          summary: `Enrolled (${data.admissionNo})`,
          actor: session.name || session.email,
        },
      ],
    };

    const cls = classes.find((c) => c.id === resolvedClassId);
    const monthlyFee = data.monthlyFeeOverride ?? cls?.monthlyFee ?? settings.defaultMonthlyFee;
    const autoEntries: FeeLedgerEntry[] = [];

    if (options?.createInitialMonthlyBill !== false && monthlyFee > 0) {
      autoEntries.push({
        id: generateId('led'),
        studentId: newStudent.id,
        classId: resolvedClassId,
        campusId: newStudent.campusId,
        date: today,
        billingMonth: currentMonth,
        type: 'monthly_tuition',
        description: `${getMonthLabel(currentMonth)} Monthly Tuition`,
        amount: monthlyFee,
      });
      if (newStudent.discountPercent > 0) {
        const discountAmt = Math.round((monthlyFee * newStudent.discountPercent) / 100);
        if (discountAmt > 0) {
          autoEntries.push({
            id: generateId('led'),
            studentId: newStudent.id,
            classId: resolvedClassId,
            campusId: newStudent.campusId,
            date: today,
            billingMonth: currentMonth,
            type: 'discount',
            description: `Student Discount (${newStudent.discountPercent}%)`,
            amount: discountAmt,
          });
        }
      }
    }
    if (options?.initialPreviousDue && options.initialPreviousDue > 0) {
      autoEntries.push({
        id: generateId('led'),
        studentId: newStudent.id,
        classId: resolvedClassId,
        campusId: newStudent.campusId,
        date: today,
        billingMonth: currentMonth,
        type: 'previous_due',
        description: 'Previous Outstanding Dues',
        amount: options.initialPreviousDue,
      });
    }

    await saveStudentWithInitialEntriesToFirestore(newStudent, autoEntries);
    get().logAudit('Students', 'Added student record', `${newStudent.firstName} ${newStudent.lastName}`);
    return newStudent;
  },

  updateStudent: async (id, patch) => {
    const { students, rawStoredClasses, session } = get();
    const existing = students.find((s) => s.id === id);
    const sanitizedPatch = { ...patch };

    if (sanitizedPatch.classId) {
      sanitizedPatch.classId = resolveFixedClassId(sanitizedPatch.classId, rawStoredClasses);
      sanitizedPatch.sectionId =
        FIXED_DEFAULT_SECTIONS.find((sec) => sec.classId === sanitizedPatch.classId)?.id ??
        existing?.sectionId ??
        '';
    }

    const targetClassId = sanitizedPatch.classId ?? existing?.classId;
    const targetRollNo = sanitizedPatch.rollNo ?? existing?.rollNo;
    if (targetClassId && targetRollNo && targetRollNo > 0) {
      const duplicateRoll = students.some(
        (s) => s.id !== id && s.classId === targetClassId && s.rollNo === targetRollNo
      );
      if (duplicateRoll) {
        throw new Error(`Roll No. ${targetRollNo} is already assigned in this class.`);
      }
    }

    const nextHistory = [
      {
        id: generateId('act'),
        date: getTodayIso(),
        category: 'profile' as const,
        summary: 'Student record updated',
        actor: session.name || session.email,
      },
      ...(existing?.activityHistory ?? []).slice(0, 39),
    ];
    await updateStudentInFirestore(id, { ...sanitizedPatch, activityHistory: nextHistory });
    get().logAudit('Students', 'Updated student record', id);
  },

  deleteStudent: async (id) => {
    const target = get().students.find((s) => s.id === id);
    await deleteStudentInFirestore(id);
    get().logAudit(
      'Students',
      'Deleted student record',
      target ? `${target.firstName} ${target.lastName}` : id
    );
  },

  setStudentStatus: async (id, status) => {
    await updateStudentInFirestore(id, { status });
  },

  addCampus: async (campus) => {
    const next = [...get().campuses, { ...campus, id: generateId('camp') }];
    await saveSettingsToFirestore({ ...buildSettingsPayload(get()), campuses: next });
    set({ campuses: next });
  },

  updateCampus: async (id, patch) => {
    const next = get().campuses.map((c) => (c.id === id ? { ...c, ...patch } : c));
    await saveSettingsToFirestore({ ...buildSettingsPayload(get()), campuses: next });
    set({ campuses: next });
  },

  addAcademicYear: async (yr) => {
    const next = [...get().academicYears, { ...yr, id: generateId('yr') }];
    await saveSettingsToFirestore({ ...buildSettingsPayload(get()), academicYears: next });
    set({ academicYears: next });
  },

  setCurrentAcademicYear: async (id) => {
    const nextYears = get().academicYears.map((y) => ({ ...y, isCurrent: y.id === id }));
    const nextSettings = { ...get().settings, currentSessionId: id };
    await saveSettingsToFirestore({
      ...buildSettingsPayload(get()),
      academicYears: nextYears,
      currentSessionId: id,
    });
    set({ academicYears: nextYears, settings: nextSettings });
  },

  // Classes are strictly locked to the 14 fixed classes; only fee overrides can be updated
  addClass: async () => {
    throw new Error('Classes are fixed to the 14 standard classes (K.G to 10).');
  },

  updateClass: async (id, patch) => {
    const next = mergeFixedClassesWithFeeOverrides(
      get().classes.map((c) => (c.id === id ? { ...c, ...patch } : c))
    );
    await saveSettingsToFirestore({
      ...buildSettingsPayload(get()),
      classes: next,
      sections: FIXED_DEFAULT_SECTIONS,
    });
    set({ classes: next, sections: FIXED_DEFAULT_SECTIONS });
  },

  deleteClass: async () => {
    throw new Error('Fixed classes cannot be deleted.');
  },

  addSection: async () => {
    // Sections remain fixed to default class sections
  },

  deleteSection: async () => {
    // Sections remain fixed to default class sections
  },

  createStarterClasses: async () => {
    const next = mergeFixedClassesWithFeeOverrides(get().classes);
    await saveSettingsToFirestore({
      ...buildSettingsPayload(get()),
      classes: next,
      sections: FIXED_DEFAULT_SECTIONS,
    });
    set({ classes: next, sections: FIXED_DEFAULT_SECTIONS });
  },

  updateSettings: async (patch) => {
    const nextSettings = { ...get().settings, ...patch };
    await saveSettingsToFirestore({
      ...buildSettingsPayload(get()),
      ...nextSettings,
    });
    set({ settings: nextSettings });
  },

  updateTeacherPermissions: async (patch) => {
    const nextSettings = {
      ...get().settings,
      teacherPermissions: {
        ...get().settings.teacherPermissions,
        ...patch,
      },
    };
    await saveSettingsToFirestore({
      ...buildSettingsPayload(get()),
      teacherPermissions: nextSettings.teacherPermissions,
    });
    set({ settings: nextSettings });
  },

  markStudentAttendance: async (records) => {
    const { session, rawStoredClasses } = get();
    const actor = session.name || session.email;
    const payload: StudentAttendanceRecord[] = records.map((rec) => {
      const resolvedClassId = resolveFixedClassId(rec.classId, rawStoredClasses);
      const resolvedSectionId =
        FIXED_DEFAULT_SECTIONS.find((sec) => sec.classId === resolvedClassId)?.id ??
        rec.sectionId ??
        '';
      return {
        id: `${rec.date}_${rec.studentId}`,
        ...rec,
        classId: resolvedClassId,
        sectionId: resolvedSectionId,
        markedBy: actor,
      };
    });
    await saveAttendanceBatchToFirestore(payload);
    get().logAudit('Attendance', `Marked attendance (${payload.length} students)`, records[0]?.date ?? '');
  },

  recordFeePayment: async ({
    studentId,
    campusId,
    amount,
    method,
    description,
    paymentDate,
    remarks,
    transactionRef,
    billingMonth = getCurrentMonthIso(),
    applyAdvanceAmount = 0,
    addExcessToAdvance = 0,
  }) => {
    const { session, settings, students, feeLedger } = get();
    const stu = students.find((s) => s.id === studentId);
    const txDate = paymentDate && /^\d{4}-\d{2}-\d{2}$/.test(paymentDate) ? paymentDate : getTodayIso();
    const cleanRef = transactionRef?.trim() || undefined;
    const cleanRemarks = remarks?.trim();
    const finalDescription =
      cleanRemarks && !description.includes(cleanRemarks)
        ? `${description} — ${cleanRemarks}`
        : description;

    // Duplicate transaction reference guard (ignores reversed receipts)
    if (cleanRef) {
      const refLower = cleanRef.toLowerCase();
      const duplicateRef = feeLedger.find(
        (e) =>
          !e.isReversed &&
          e.type === 'payment' &&
          (e.transactionRef ?? '').trim().toLowerCase() === refLower
      );
      if (duplicateRef) {
        throw new Error(
          `Duplicate payment blocked: Transaction Ref "${cleanRef}" was already used on receipt ${duplicateRef.receiptNo ?? duplicateRef.id}.`
        );
      }
    }

    // Duplicate identical active payment guard (same student, date, month, amount, method & description)
    if (amount > 0) {
      const duplicatePayment = feeLedger.find(
        (e) =>
          e.studentId === studentId &&
          !e.isReversed &&
          e.type === 'payment' &&
          e.date === txDate &&
          e.billingMonth === billingMonth &&
          e.amount === amount &&
          (e.paymentMethod ?? '') === method &&
          e.description === finalDescription
      );
      if (duplicatePayment) {
        throw new Error(
          `Duplicate payment blocked: an identical ${method} payment (${settings.currencySymbol}${amount.toLocaleString()}) on ${txDate} is already saved as receipt ${duplicatePayment.receiptNo ?? duplicatePayment.id}.`
        );
      }
    }

    const receiptNo = `${settings.receiptPrefix}-${Date.now().toString().slice(-4)}${Math.floor(10 + Math.random() * 89)}`;
    const newEntries: FeeLedgerEntry[] = [];
    const actorName = session.name || session.email;

    let primaryEntry: FeeLedgerEntry | null = null;
    if (amount > 0) {
      primaryEntry = {
        id: generateId('led'),
        studentId,
        classId: stu?.classId ?? '',
        campusId,
        date: txDate,
        billingMonth,
        type: 'payment',
        description: finalDescription,
        amount,
        paymentMethod: method,
        transactionRef: cleanRef,
        receiptNo,
        collectedBy: actorName,
      };
      newEntries.push(primaryEntry);
    }

    if (applyAdvanceAmount > 0) {
      const advEntry: FeeLedgerEntry = {
        id: generateId('led'),
        studentId,
        classId: stu?.classId ?? '',
        campusId,
        date: txDate,
        billingMonth,
        type: 'advance_applied',
        description: `Advance Credit Applied (${receiptNo})`,
        amount: applyAdvanceAmount,
        paymentMethod: method,
        transactionRef: cleanRef,
        receiptNo,
        collectedBy: actorName,
      };
      newEntries.push(advEntry);
      if (!primaryEntry) primaryEntry = advEntry;
    }

    await recordFeePaymentTransaction({
      studentId,
      classId: stu?.classId ?? '',
      entries: newEntries,
      applyAdvanceAmount,
      addExcessToAdvance,
      activityEntry: {
        id: generateId('act'),
        date: txDate,
        category: 'fee',
        summary: `Fee Receipt ${receiptNo}: ${settings.currencySymbol}${amount + applyAdvanceAmount}`,
        actor: actorName,
      },
    });

    get().logAudit('Fee Desk', `Collected fee payment ${receiptNo}`, studentId);
    return primaryEntry!;
  },

  recordWaiverOrDiscount: async ({ studentId, campusId, type, amount, description }) => {
    const today = getTodayIso();
    const stu = get().students.find((s) => s.id === studentId);
    const entry: FeeLedgerEntry = {
      id: generateId('led'),
      studentId,
      classId: stu?.classId ?? '',
      campusId,
      date: today,
      billingMonth: today.slice(0, 7),
      type,
      description,
      amount,
      collectedBy: get().session.name || get().session.email,
    };
    await createFeeLedgerEntryInFirestore(entry);
    get().logAudit('Finance', `Applied ${type} (${amount})`, studentId);
    return entry;
  },

  addFeeCharge: async ({ studentId, campusId, type, amount, billingMonth, description }) => {
    const stu = get().students.find((s) => s.id === studentId);
    const entry: FeeLedgerEntry = {
      id: generateId('led'),
      studentId,
      classId: stu?.classId ?? '',
      campusId,
      date: getTodayIso(),
      billingMonth,
      type,
      description,
      amount,
    };
    await createFeeLedgerEntryInFirestore(entry);
    get().logAudit('Finance', `Added fee charge (${type})`, studentId);
    return entry;
  },

  reverseLedgerEntry: async (entryId, reason) => {
    const actor = get().session.name || get().session.email;
    const target = get().feeLedger.find((e) => e.id === entryId);
    if (!target || target.isReversed) return;

    const reversalEntry: FeeLedgerEntry = {
      id: generateId('led'),
      studentId: target.studentId,
      classId: target.classId,
      campusId: target.campusId,
      date: getTodayIso(),
      billingMonth: target.billingMonth,
      type: 'reversal',
      description: `Reversal of ${target.receiptNo ?? target.description}: ${reason}`,
      amount: target.amount,
      reversedEntryId: target.id,
      collectedBy: actor,
    };

    await reverseLedgerEntryTransaction({
      targetEntryId: entryId,
      reversalEntry,
    });
    get().logAudit('Cash Desk', `Reversed entry (${reason})`, entryId);
  },

  updateTeacherClassAccess: async (uid, assignedClassIds) => {
    const normalized = await updateTeacherUserClassAccessInFirestore(uid, assignedClassIds);
    set((state) => ({
      allUsers: state.allUsers.map((u) =>
        u.uid === uid
          ? { ...u, assignedClassIds: normalized, classScopeRestricted: true }
          : u
      ),
    }));
    get().logAudit(
      'Settings',
      `Updated teacher class access (${normalized.length} classes)`,
      uid
    );
  },

  addStaffMember: async (member, initialPassword) => {
    const created: StaffMember = {
      ...member,
      id: generateId('stf'),
      evaluations: [],
    };
    delete created.loginPassword;
    const result = await saveTeacherAndInviteToFirestore({
      teacher: created,
      isNew: true,
      initialPassword,
    });
    get().logAudit('Teachers', 'Added teacher profile', `${created.firstName} ${created.lastName}`);
    return { member: created, ...result };
  },

  updateStaffMember: async (id, patch) => {
    const existing = get().staff.find((m) => m.id === id);
    if (!existing) return;
    const updated: StaffMember = { ...existing, ...patch };
    delete updated.loginPassword;
    await syncTeacherStatusAndInviteInFirestore(updated);
    get().logAudit('Teachers', 'Updated teacher profile', id);
  },

  deleteStaffMember: async (id) => {
    const target = get().staff.find((s) => s.id === id);
    if (!target) return;
    await deleteTeacherAndInviteFromFirestore(target);
    get().logAudit(
      'Teachers',
      'Removed teacher record',
      `${target.firstName} ${target.lastName}`
    );
  },

  sendTeacherPasswordResetEmail: async (email) => {
    await sendFirebasePasswordReset(email);
    get().logAudit('Teachers', 'Sent password reset email', email);
  },

  addDisciplineRecord: async (rec) => {
    const stu = get().students.find((s) => s.id === rec.studentId);
    const fullRec: DisciplineRecord = {
      ...rec,
      id: generateId('dis'),
      classId: rec.classId ?? stu?.classId ?? '',
    };
    await saveComplaintToFirestore(fullRec, true);
    get().logAudit('Complaints', 'Submitted complaint record', rec.title);
  },

  updateDisciplineStatus: async (id, status) => {
    const existing = get().disciplineRecords.find((d) => d.id === id);
    if (!existing) return;
    await saveComplaintToFirestore({ ...existing, status }, false);
  },

  updateComplaint: async (id, patch) => {
    const existing = get().disciplineRecords.find((d) => d.id === id);
    if (!existing) return;
    await saveComplaintToFirestore({ ...existing, ...patch }, false);
    get().logAudit('Complaints', 'Updated complaint', id);
  },

  deleteComplaint: async (id) => {
    const existing = get().disciplineRecords.find((d) => d.id === id);
    await deleteComplaintFromFirestore(id);
    get().logAudit('Complaints', 'Deleted complaint', existing?.title ?? id);
  },

  addNotice: async (notice) => {
    const item: NoticeMessage = {
      ...notice,
      id: generateId('not'),
      createdAt: getTodayIso(),
    };
    await saveNoticeToFirestore(item);
    get().logAudit('Notices', 'Published academy notice', notice.title);
  },

  deleteNotice: async (id) => {
    const existing = get().notices.find((n) => n.id === id);
    await deleteNoticeFromFirestore(id);
    get().logAudit('Notices', 'Deleted academy notice', existing?.title ?? id);
  },
}));
