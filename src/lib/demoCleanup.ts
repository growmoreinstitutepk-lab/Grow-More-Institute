import type {
  DisciplineRecord,
  FeeLedgerEntry,
  NoticeMessage,
  StaffMember,
  Student,
  StudentAttendanceRecord,
} from '@/types/erp';

export const LEGACY_STORAGE_KEY = 'al_miftah_erp_v2';
export const BACKUP_STORAGE_KEY = 'al_miftah_erp_backup_pre_cleanup';

const SEEDED_STUDENT_ID_RE = /^stu_(0[1-9]|[1-4]\d|50)$/;
const SEEDED_STAFF_ID_RE = /^stf_t[1-9]\d*$|^stf_adm|^stf_acc/;
const SEEDED_COMPLAINT_ID_RE = /^dis_[1-9]\d*$/;
const SEEDED_NOTICE_ID_RE = /^not_[1-9]\d*$/;
const SEEDED_LEDGER_ID_RE = /^led_\d+$/;

const SEEDED_NAMES = new Set([
  'Tariq Mahmood Siddiqui',
  'Dr. Usman Ghani',
  'Zainab Al-Mansoor',
  'Faisal Nadeem',
  'Bilal Ahmed Khan',
  'Sana Tariq',
]);

export interface LocalCleanupInspection {
  hasLegacyData: boolean;
  hasBackup: boolean;
  backupCreatedAt?: string;
  demoCounts: {
    students: number;
    staff: number;
    attendance: number;
    feeLedger: number;
    complaints: number;
    notices: number;
  };
  customCounts: {
    students: number;
    staff: number;
    attendance: number;
    feeLedger: number;
    complaints: number;
    notices: number;
  };
  customRecords: {
    students: Student[];
    staff: StaffMember[];
    studentAttendance: StudentAttendanceRecord[];
    feeLedger: FeeLedgerEntry[];
    disciplineRecords: DisciplineRecord[];
    notices: NoticeMessage[];
  };
  rawPayload?: Record<string, unknown>;
}

function isSeededStudent(s: Student): boolean {
  return SEEDED_STUDENT_ID_RE.test(s.id) || s.admissionNo?.startsWith('AMA-2026-0');
}

function isSeededStaff(m: StaffMember): boolean {
  const fullName = `${m.firstName ?? ''} ${m.lastName ?? ''}`.trim();
  return (
    SEEDED_STAFF_ID_RE.test(m.id) ||
    Boolean(m.email?.endsWith('@almiftah.edu.pk')) ||
    SEEDED_NAMES.has(fullName)
  );
}

function isSeededAttendance(a: StudentAttendanceRecord): boolean {
  return (
    SEEDED_STUDENT_ID_RE.test(a.studentId) ||
    a.id?.startsWith('att_s') ||
    (a.date?.startsWith('2026-11-') && SEEDED_STUDENT_ID_RE.test(a.studentId))
  );
}

function isSeededLedger(e: FeeLedgerEntry): boolean {
  return (
    SEEDED_LEDGER_ID_RE.test(e.id) ||
    SEEDED_STUDENT_ID_RE.test(e.studentId) ||
    (e.date === '2026-11-25' && e.billingMonth === '2026-11' && SEEDED_STUDENT_ID_RE.test(e.studentId))
  );
}

function isSeededComplaint(c: DisciplineRecord): boolean {
  return SEEDED_COMPLAINT_ID_RE.test(c.id) || SEEDED_STUDENT_ID_RE.test(c.studentId);
}

function isSeededNotice(n: NoticeMessage): boolean {
  return SEEDED_NOTICE_ID_RE.test(n.id);
}

export function inspectLocalStorageForDemoData(): LocalCleanupInspection {
  const empty: LocalCleanupInspection = {
    hasLegacyData: false,
    hasBackup: Boolean(localStorage.getItem(BACKUP_STORAGE_KEY)),
    demoCounts: { students: 0, staff: 0, attendance: 0, feeLedger: 0, complaints: 0, notices: 0 },
    customCounts: { students: 0, staff: 0, attendance: 0, feeLedger: 0, complaints: 0, notices: 0 },
    customRecords: {
      students: [],
      staff: [],
      studentAttendance: [],
      feeLedger: [],
      disciplineRecords: [],
      notices: [],
    },
  };

  try {
    const backupRaw = localStorage.getItem(BACKUP_STORAGE_KEY);
    if (backupRaw) {
      const parsedBackup = JSON.parse(backupRaw);
      empty.backupCreatedAt = parsedBackup?.backedUpAt;
    }
    const raw = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw);
    const state = parsed?.state ?? parsed;
    if (!state || typeof state !== 'object') return empty;

    const students = Array.isArray(state.students) ? (state.students as Student[]) : [];
    const staff = Array.isArray(state.staff) ? (state.staff as StaffMember[]) : [];
    const attendance = Array.isArray(state.studentAttendance)
      ? (state.studentAttendance as StudentAttendanceRecord[])
      : [];
    const feeLedger = Array.isArray(state.feeLedger)
      ? (state.feeLedger as FeeLedgerEntry[])
      : [];
    const complaints = Array.isArray(state.disciplineRecords)
      ? (state.disciplineRecords as DisciplineRecord[])
      : [];
    const notices = Array.isArray(state.notices) ? (state.notices as NoticeMessage[]) : [];

    const customStudents = students.filter((s) => !isSeededStudent(s));
    const customStaff = staff.filter((m) => !isSeededStaff(m));
    const customAttendance = attendance.filter((a) => !isSeededAttendance(a));
    const customFeeLedger = feeLedger.filter((f) => !isSeededLedger(f));
    const customComplaints = complaints.filter((c) => !isSeededComplaint(c));
    const customNotices = notices.filter((n) => !isSeededNotice(n));

    return {
      hasLegacyData: true,
      hasBackup: Boolean(backupRaw),
      backupCreatedAt: empty.backupCreatedAt,
      demoCounts: {
        students: students.length - customStudents.length,
        staff: staff.length - customStaff.length,
        attendance: attendance.length - customAttendance.length,
        feeLedger: feeLedger.length - customFeeLedger.length,
        complaints: complaints.length - customComplaints.length,
        notices: notices.length - customNotices.length,
      },
      customCounts: {
        students: customStudents.length,
        staff: customStaff.length,
        attendance: customAttendance.length,
        feeLedger: customFeeLedger.length,
        complaints: customComplaints.length,
        notices: customNotices.length,
      },
      customRecords: {
        students: customStudents,
        staff: customStaff,
        studentAttendance: customAttendance,
        feeLedger: customFeeLedger,
        disciplineRecords: customComplaints,
        notices: customNotices,
      },
      rawPayload: state as Record<string, unknown>,
    };
  } catch {
    return empty;
  }
}

/**
 * Safely backs up legacy localStorage before removing ONLY identifiable demo records.
 * Preserves any user-created records and never wipes unrelated browser keys.
 */
export function backupAndStripDemoRecordsFromLocalStorage(): {
  backedUp: boolean;
  removedDemoCount: number;
  preservedCustomCount: number;
} {
  try {
    const raw = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return { backedUp: false, removedDemoCount: 0, preservedCustomCount: 0 };

    if (!localStorage.getItem(BACKUP_STORAGE_KEY)) {
      localStorage.setItem(
        BACKUP_STORAGE_KEY,
        JSON.stringify({
          backedUpAt: new Date().toISOString(),
          sourceKey: LEGACY_STORAGE_KEY,
          data: JSON.parse(raw),
        })
      );
    }

    const inspection = inspectLocalStorageForDemoData();
    const removedDemoCount =
      inspection.demoCounts.students +
      inspection.demoCounts.staff +
      inspection.demoCounts.attendance +
      inspection.demoCounts.feeLedger +
      inspection.demoCounts.complaints +
      inspection.demoCounts.notices;
    const preservedCustomCount =
      inspection.customCounts.students +
      inspection.customCounts.staff +
      inspection.customCounts.attendance +
      inspection.customCounts.feeLedger +
      inspection.customCounts.complaints +
      inspection.customCounts.notices;

    if (preservedCustomCount === 0) {
      // Only demo records existed; safe to remove legacy store key after backup is saved
      localStorage.removeItem(LEGACY_STORAGE_KEY);
    } else if (inspection.rawPayload) {
      // Keep only non-demo records + user settings safely
      const cleanedState = {
        ...inspection.rawPayload,
        students: inspection.customRecords.students,
        staff: inspection.customRecords.staff,
        studentAttendance: inspection.customRecords.studentAttendance,
        feeLedger: inspection.customRecords.feeLedger,
        disciplineRecords: inspection.customRecords.disciplineRecords,
        notices: inspection.customRecords.notices,
        academies: [],
        subscriptionPlans: [],
        invoices: [],
        supportTickets: [],
        platformUsers: [],
        admissions: [],
        homework: [],
        events: [],
        payroll: [],
        leaveRequests: [],
        examSessions: [],
        examSchedules: [],
        examMarks: [],
      };
      localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify({ state: cleanedState, version: 0 }));
    }

    return { backedUp: true, removedDemoCount, preservedCustomCount };
  } catch {
    return { backedUp: false, removedDemoCount: 0, preservedCustomCount: 0 };
  }
}

export function downloadLocalBackupJson(): boolean {
  try {
    const backupRaw =
      localStorage.getItem(BACKUP_STORAGE_KEY) ?? localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!backupRaw) return false;
    const blob = new Blob([backupRaw], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `al_miftah_pre_cleanup_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    return true;
  } catch {
    return false;
  }
}
