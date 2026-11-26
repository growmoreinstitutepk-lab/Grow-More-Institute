import type { TeacherPermissions, UserRole } from '@/types/erp';

export type ErpModule =
  | 'dashboard'
  | 'students'
  | 'add_student'
  | 'attendance'
  | 'finance'
  | 'cash_desk'
  | 'complaints'
  | 'teachers'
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

export const PRIMARY_ROLES: UserRole[] = ['academy_owner', 'teacher'];

const ADMIN_MODULES: ErpModule[] = [
  'dashboard',
  'students',
  'add_student',
  'attendance',
  'finance',
  'cash_desk',
  'complaints',
  'teachers',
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
  academy_owner: {
    id: 'academy_owner',
    label: 'Super Admin',
    description: 'Full academy control across students, attendance, fees, complaints, teachers, reports, and settings',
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
  // Compatibility aliases kept for safe session hydration
  super_admin: {
    id: 'super_admin',
    label: 'Super Admin',
    description: 'Full academy administrator workspace',
    defaultRoute: '/dashboard',
    allowedModules: ADMIN_MODULES,
  },
  campus_admin: {
    id: 'campus_admin',
    label: 'Super Admin',
    description: 'Academy administrator workspace',
    defaultRoute: '/dashboard',
    allowedModules: ADMIN_MODULES,
  },
  accountant: {
    id: 'accountant',
    label: 'Super Admin',
    description: 'Academy fee management workspace',
    defaultRoute: '/finance',
    allowedModules: ADMIN_MODULES,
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
  return role === 'academy_owner' || role === 'super_admin' || role === 'campus_admin' || role === 'accountant';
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
