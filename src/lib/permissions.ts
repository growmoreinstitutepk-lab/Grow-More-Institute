import type { AcademicClass, StaffMember, TeacherPermissions, UserRole } from '@/types/erp';
import { FIXED_CLASS_IDS, normalizeClassIdList } from '@/data/fixedClasses';

export type ErpModule =
  | 'dashboard'
  | 'students'
  | 'add_student'
  | 'attendance'
  | 'finance'
  | 'cash_desk'
  | 'complaints'
  | 'teacher_portal'
  | 'teacher_profile'
  | 'reports'
  | 'settings';

export interface RoleMeta {
  id: UserRole;
  label: string;
  description: string;
  defaultRoute: string;
  allowedModules: ErpModule[];
}

export const PRIMARY_ROLES: UserRole[] = ['super_admin', 'teacher'];

const ADMIN_MODULES: ErpModule[] = [
  'dashboard',
  'students',
  'add_student',
  'attendance',
  'finance',
  'cash_desk',
  'complaints',
  'reports',
  'settings',
];

const TEACHER_BASE_MODULES: ErpModule[] = [
  'teacher_portal',
  'students',
  'add_student',
  'attendance',
  'finance',
  'cash_desk',
  'complaints',
  'teacher_profile',
];

export const ROLE_DEFINITIONS: Record<UserRole, RoleMeta> = {
  super_admin: {
    id: 'super_admin',
    label: 'Super Admin',
    description: 'Full academy control across students, attendance, fees, complaints, reports, and settings',
    defaultRoute: '/dashboard',
    allowedModules: ADMIN_MODULES,
  },
  academy_owner: {
    id: 'academy_owner',
    label: 'Super Admin',
    description: 'Full academy control across students, attendance, fees, complaints, reports, and settings',
    defaultRoute: '/dashboard',
    allowedModules: ADMIN_MODULES,
  },
  teacher: {
    id: 'teacher',
    label: 'Teacher',
    description: 'Scoped access to assigned classes for attendance, student profiles, fee collection, and complaints',
    defaultRoute: '/teacher-portal',
    allowedModules: TEACHER_BASE_MODULES,
  },
  // Compatibility aliases kept for safe session hydration (strictly non-admin)
  campus_admin: {
    id: 'campus_admin',
    label: 'Teacher',
    description: 'Teacher workspace',
    defaultRoute: '/teacher-portal',
    allowedModules: TEACHER_BASE_MODULES,
  },
  accountant: {
    id: 'accountant',
    label: 'Teacher',
    description: 'Teacher workspace',
    defaultRoute: '/teacher-portal',
    allowedModules: TEACHER_BASE_MODULES,
  },
  student: {
    id: 'student',
    label: 'Teacher',
    description: 'Teacher workspace',
    defaultRoute: '/teacher-portal',
    allowedModules: TEACHER_BASE_MODULES,
  },
  parent: {
    id: 'parent',
    label: 'Teacher',
    description: 'Teacher workspace',
    defaultRoute: '/teacher-portal',
    allowedModules: TEACHER_BASE_MODULES,
  },
  reception: {
    id: 'reception',
    label: 'Teacher',
    description: 'Teacher workspace',
    defaultRoute: '/teacher-portal',
    allowedModules: TEACHER_BASE_MODULES,
  },
};

export function isAdminRole(role: UserRole): boolean {
  return role === 'super_admin' || role === 'academy_owner';
}

export function canAccessModule(
  role: UserRole,
  module: ErpModule,
  teacherPermissions?: TeacherPermissions
): boolean {
  if (isAdminRole(role)) {
    return ADMIN_MODULES.includes(module);
  }

  // Teacher permission enforcement
  if (teacherPermissions) {
    if (module === 'add_student' && !teacherPermissions.canAddStudent) return false;
    if (module === 'attendance' && !teacherPermissions.canMarkAttendance) return false;
    if (module === 'finance' && !teacherPermissions.canViewFees) return false;
    if (module === 'cash_desk' && !teacherPermissions.canReceiveFee) return false;
    if (module === 'complaints' && !teacherPermissions.canSubmitComplaints) return false;
  }

  return TEACHER_BASE_MODULES.includes(module);
}

/**
 * Resolves the authoritative assigned class IDs for a Teacher view (or Super Admin previewing Teacher Portal).
 * Always checks userRecord.assignedClassIds first, then matching staff record, and normalizes to the 14 fixed classes.
 */
export function getEffectiveAssignedClassIds(
  userRecord: {
    role?: string;
    email?: string;
    linkedTeacherId?: string;
    assignedClassIds?: string[];
  } | null | undefined,
  staff: StaffMember[],
  legacyClasses: AcademicClass[] = []
): string[] {
  if (!userRecord) return [];

  // Super Admin previewing Teacher Portal sees all 14 fixed classes unless they have a linked subset
  if (userRecord.role === 'super_admin' || userRecord.role === 'academy_owner') {
    return FIXED_CLASS_IDS;
  }

  const fromUser = normalizeClassIdList(userRecord.assignedClassIds, legacyClasses);
  if (fromUser.length > 0) return fromUser;

  const emailLower = (userRecord.email ?? '').trim().toLowerCase();
  const matchedStaff =
    (userRecord.linkedTeacherId
      ? staff.find((m) => m.id === userRecord.linkedTeacherId)
      : undefined) ??
    (emailLower
      ? staff.find((m) => m.email.trim().toLowerCase() === emailLower)
      : undefined);

  if (matchedStaff) {
    return normalizeClassIdList(matchedStaff.assignedClassIds, legacyClasses);
  }

  return [];
}
