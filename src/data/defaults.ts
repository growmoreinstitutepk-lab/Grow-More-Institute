import type {
  AcademicClass,
  AcademicGroup,
  AcademicHoliday,
  AcademicYear,
  Academy,
  AcademyEvent,
  AcademySettings,
  AdmissionApplication,
  AuditLog,
  AuthSession,
  Campus,
  ClassSection,
  DisciplineRecord,
  ExamMark,
  ExamSchedule,
  ExamSession,
  ExpenseRecord,
  FeeLedgerEntry,
  GradingRule,
  HomeworkAssignment,
  LeaveRequest,
  NoticeMessage,
  OtherIncomeRecord,
  PayrollRecord,
  PlatformUser,
  StaffAttendanceRecord,
  StaffMember,
  Student,
  StudentAttendanceRecord,
  Subject,
  SubscriptionInvoice,
  SubscriptionPlan,
  SupportTicket,
  TimetableSlot,
} from '@/types/erp';

export const ASSETS = {
  emblem: '/src/assets/images/growmore_emblem_1795688181267.jpg',
  principalAvatar: '/src/assets/images/avatar_principal_1795597888846.jpg',
  studentBoyAvatar: '/src/assets/images/avatar_student_boy_1795597890539.jpg',
  teacherFemaleAvatar: '/src/assets/images/avatar_teacher_female_1795597889724.jpg',
};

export interface ErpAppState {
  session: AuthSession;
  selectedCampusId: string;
  selectedAcademyId: string;
  academies: Academy[];
  subscriptionPlans: SubscriptionPlan[];
  invoices: SubscriptionInvoice[];
  supportTickets: SupportTicket[];
  platformUsers: PlatformUser[];
  auditLogs: AuditLog[];
  campuses: Campus[];
  academicYears: AcademicYear[];
  groups: AcademicGroup[];
  classes: AcademicClass[];
  sections: ClassSection[];
  subjects: Subject[];
  timetable: TimetableSlot[];
  holidays: AcademicHoliday[];
  students: Student[];
  admissions: AdmissionApplication[];
  studentAttendance: StudentAttendanceRecord[];
  staffAttendance: StaffAttendanceRecord[];
  gradingRules: GradingRule[];
  examSessions: ExamSession[];
  examSchedules: ExamSchedule[];
  examMarks: ExamMark[];
  feeLedger: FeeLedgerEntry[];
  otherIncome: OtherIncomeRecord[];
  expenses: ExpenseRecord[];
  staff: StaffMember[];
  leaveRequests: LeaveRequest[];
  payroll: PayrollRecord[];
  homework: HomeworkAssignment[];
  disciplineRecords: DisciplineRecord[];
  notices: NoticeMessage[];
  events: AcademyEvent[];
  settings: AcademySettings;
}

export const DEFAULT_CAMPUSES: Campus[] = [
  {
    id: 'camp_main',
    academyId: 'acad_almiftah',
    name: 'Main Campus',
    code: 'MAIN',
    address: '',
    phone: '',
    principalName: '',
    capacity: 250,
    status: 'active',
  },
];

export const DEFAULT_ACADEMIC_YEARS: AcademicYear[] = [
  {
    id: 'yr_current',
    name: `${new Date().getFullYear()}-${new Date().getFullYear() + 1}`,
    startDate: `${new Date().getFullYear()}-04-01`,
    endDate: `${new Date().getFullYear() + 1}-03-31`,
    isCurrent: true,
    status: 'active',
  },
];

export const DEFAULT_GROUPS: AcademicGroup[] = [
  { id: 'grp_bio', name: 'Science (Biology)', code: 'SCI-BIO', subjectIds: ['sub_phy', 'sub_chem', 'sub_bio', 'sub_math', 'sub_eng'] },
  { id: 'grp_cs', name: 'Science (Computer)', code: 'SCI-CS', subjectIds: ['sub_phy', 'sub_chem', 'sub_cs', 'sub_math', 'sub_eng'] },
  { id: 'grp_gen', name: 'General / Humanities', code: 'GEN', subjectIds: ['sub_math', 'sub_eng', 'sub_urd', 'sub_isl'] },
];

export const DEFAULT_SUBJECTS: Subject[] = [
  { id: 'sub_math', name: 'Mathematics', code: 'MATH', category: 'Compulsory', maxMarks: 100, passingMarks: 40 },
  { id: 'sub_phy', name: 'Physics', code: 'PHY', category: 'Science', maxMarks: 100, passingMarks: 40 },
  { id: 'sub_chem', name: 'Chemistry', code: 'CHEM', category: 'Science', maxMarks: 100, passingMarks: 40 },
  { id: 'sub_bio', name: 'Biology', code: 'BIO', category: 'Science', maxMarks: 100, passingMarks: 40 },
  { id: 'sub_cs', name: 'Computer Science', code: 'CS', category: 'Science', maxMarks: 100, passingMarks: 40 },
  { id: 'sub_eng', name: 'English', code: 'ENG', category: 'Language', maxMarks: 100, passingMarks: 40 },
  { id: 'sub_urd', name: 'Urdu', code: 'URD', category: 'Language', maxMarks: 100, passingMarks: 40 },
  { id: 'sub_isl', name: 'Islamiat', code: 'ISL', category: 'Compulsory', maxMarks: 100, passingMarks: 40 },
];

export const DEFAULT_SETTINGS: AcademySettings = {
  academyName: 'Growmore Academy',
  tagline: 'Excellence in Learning & Character',
  logoUrl: ASSETS.emblem,
  brandingCustomized: false,
  phone: '',
  email: '',
  website: '',
  address: '',
  currencySymbol: 'Rs. ',
  currentSessionId: 'yr_current',
  receiptPrefix: 'GMA-RCT',
  receiptFooterNote: 'Thank you for your timely fee submission.',
  idCardValidity: `${new Date().getFullYear()}-${new Date().getFullYear() + 1}`,
  lateThresholdMinutes: 15,
  defaultMonthlyFee: 8500,
  maxDiscountPercent: 50,
  themeAccent: 'royal',
  teacherPermissions: {
    canAddStudent: true,
    canEditStudent: true,
    canMarkAttendance: true,
    canViewFees: true,
    canReceiveFee: true,
    canSubmitComplaints: true,
  },
  totmWeights: {
    punctuality: 20,
    regularity: 20,
    passingRatio: 25,
    dailyPerformance: 15,
    questionnaire: 10,
    customCriteria: 10,
  },
  notifications: {
    feeReminders: true,
    absentAlerts: true,
    resultPublishedAlerts: true,
  },
};

export function createStarterClassesTemplate(): {
  classes: AcademicClass[];
  sections: ClassSection[];
} {
  const classes: AcademicClass[] = [
    {
      id: 'cls_9',
      campusId: 'camp_main',
      name: 'Class 9',
      order: 1,
      monthlyFee: 8500,
      admissionFee: 5000,
      testSessionFee: 1500,
      capacity: 30,
      groupIds: ['grp_bio', 'grp_cs'],
    },
    {
      id: 'cls_10',
      campusId: 'camp_main',
      name: 'Class 10',
      order: 2,
      monthlyFee: 9500,
      admissionFee: 5000,
      testSessionFee: 1500,
      capacity: 30,
      groupIds: ['grp_bio', 'grp_cs'],
    },
  ];
  const sections: ClassSection[] = [
    { id: 'sec_9_a', classId: 'cls_9', campusId: 'camp_main', name: 'Section A', room: 'Room 101', capacity: 30 },
    { id: 'sec_10_a', classId: 'cls_10', campusId: 'camp_main', name: 'Section A', room: 'Room 102', capacity: 30 },
  ];
  return { classes, sections };
}

export function createCleanAcademyState(): ErpAppState {
  return {
    session: {
      userId: '',
      name: '',
      email: '',
      role: 'academy_owner',
      avatarUrl: ASSETS.principalAvatar,
      academyId: 'acad_almiftah',
      campusId: 'all',
    },
    selectedCampusId: 'all',
    selectedAcademyId: 'acad_almiftah',
    academies: [],
    subscriptionPlans: [],
    invoices: [],
    supportTickets: [],
    platformUsers: [],
    auditLogs: [],
    campuses: DEFAULT_CAMPUSES,
    academicYears: DEFAULT_ACADEMIC_YEARS,
    groups: DEFAULT_GROUPS,
    classes: [],
    sections: [],
    subjects: DEFAULT_SUBJECTS,
    timetable: [],
    holidays: [],
    students: [],
    admissions: [],
    studentAttendance: [],
    staffAttendance: [],
    gradingRules: [],
    examSessions: [],
    examSchedules: [],
    examMarks: [],
    feeLedger: [],
    otherIncome: [],
    expenses: [],
    staff: [],
    leaveRequests: [],
    payroll: [],
    homework: [],
    disciplineRecords: [],
    notices: [],
    events: [],
    settings: DEFAULT_SETTINGS,
  };
}
