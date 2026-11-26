export type UserRole =
  | 'super_admin'
  | 'academy_owner'
  | 'campus_admin'
  | 'accountant'
  | 'teacher'
  | 'student'
  | 'parent'
  | 'reception';

export interface AuthSession {
  userId: string;
  name: string;
  email: string;
  role: UserRole;
  avatarUrl?: string;
  academyId: string;
  campusId: string; // 'all' for owners/accountants or specific campus id for campus_admin
  linkedTeacherId?: string;
  linkedStudentId?: string;
  linkedChildrenIds?: string[];
}

export type AcademyStatus = 'active' | 'trial' | 'suspended' | 'archived';

export interface SubscriptionPlan {
  id: string;
  name: string;
  audience: string;
  monthlyPrice: number;
  annualPrice: number;
  trialDays: number;
  studentLimit: number;
  campusLimit: number;
  storageLimitGb: number;
  features: string[];
}

export interface Academy {
  id: string;
  name: string;
  code: string;
  logoUrl: string;
  ownerName: string;
  ownerEmail: string;
  phone: string;
  city: string;
  address: string;
  status: AcademyStatus;
  planId: string;
  subscriptionStart: string;
  subscriptionExpiry: string;
  discountPercent: number;
  studentCount: number;
  staffCount: number;
  campusCount: number;
  storageUsedGb: number;
  createdAt: string;
  featureFlags: {
    whatsappPreview: boolean;
    onlinePortal: boolean;
    examAnalytics: boolean;
    payrollModule: boolean;
    multiCampus: boolean;
  };
}

export interface SubscriptionInvoice {
  id: string;
  invoiceNumber: string;
  academyId: string;
  academyName: string;
  planName: string;
  amount: number;
  discount: number;
  netAmount: number;
  status: 'paid' | 'pending' | 'overdue';
  issuedDate: string;
  dueDate: string;
  paidDate?: string;
  method?: string;
}

export interface SupportTicket {
  id: string;
  ticketNumber: string;
  academyId: string;
  academyName: string;
  subject: string;
  category: 'billing' | 'technical' | 'onboarding' | 'feature';
  priority: 'low' | 'medium' | 'high';
  status: 'open' | 'in_progress' | 'resolved';
  createdAt: string;
  requester: string;
}

export interface AuditLog {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: UserRole;
  module: string;
  action: string;
  target: string;
  academyId: string;
}

export interface PlatformUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  academyId: string;
  campusId: string;
  status: 'active' | 'inactive';
  lastActive: string;
}

export interface Campus {
  id: string;
  academyId: string;
  name: string;
  code: string;
  address: string;
  phone: string;
  principalName: string;
  capacity: number;
  status: 'active' | 'inactive';
}

export interface AcademicYear {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  status: 'active' | 'archived' | 'upcoming';
}

export interface AcademicGroup {
  id: string;
  name: string; // e.g., Science (Biology), Science (Computer), Arts & Humanities, General
  code: string;
  subjectIds: string[];
}

export interface AcademicClass {
  id: string;
  campusId: string;
  name: string; // e.g., Junior Grade 7, Class 9, Class 10
  order: number;
  monthlyFee: number;
  admissionFee: number;
  testSessionFee: number;
  capacity: number;
  groupIds: string[];
}

export interface ClassSection {
  id: string;
  classId: string;
  campusId: string;
  name: string; // A, B, Morning, Evening
  room: string;
  capacity: number;
  classTeacherId?: string;
}

export interface Subject {
  id: string;
  name: string;
  code: string;
  category: 'Science' | 'Arts' | 'Compulsory' | 'Language';
  maxMarks: number;
  passingMarks: number;
}

export interface TimetableSlot {
  id: string;
  campusId: string;
  classId: string;
  sectionId: string;
  day: 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday';
  period: string; // e.g. '08:00 - 08:45'
  subjectId: string;
  teacherId: string;
  room: string;
}

export interface AcademicHoliday {
  id: string;
  title: string;
  date: string;
  endDate?: string;
  type: 'holiday' | 'exam' | 'event';
  campusId: string; // 'all' or specific
}

export type StudentStatus = 'active' | 'inactive' | 'archived' | 'transferred' | 'graduated';
export type FeeStatus = 'paid' | 'partial' | 'pending' | 'overdue';

export interface StudentGuardian {
  fatherName: string;
  fatherPhone: string;
  fatherCnic: string;
  fatherOccupation: string;
  motherName: string;
  motherPhone?: string;
  guardianName: string;
  guardianRelation: string;
  guardianPhone: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  address: string;
}

export interface StudentDocument {
  id: string;
  title: string;
  type: 'B-Form / Birth Cert' | 'Previous Result Card' | 'Leaving Certificate' | 'Guardian CNIC' | 'Medical Record';
  uploadedAt: string;
  verified: boolean;
}

export interface StudentActivityLog {
  id: string;
  date: string;
  category: 'admission' | 'fee' | 'academic' | 'attendance' | 'discipline' | 'profile';
  summary: string;
  actor: string;
}

export interface Student {
  id: string;
  academyId: string;
  campusId: string;
  admissionNo: string;
  rollNo: number; // strictly class + section scoped
  firstName: string;
  lastName: string;
  photoUrl: string;
  gender: 'Male' | 'Female';
  dateOfBirth: string;
  bloodGroup: string;
  phone: string;
  email?: string;
  classId: string;
  sectionId: string;
  groupId: string;
  admissionDate: string;
  status: StudentStatus;
  academicStatus: 'good_standing' | 'probation' | 'honors';
  monthlyFeeOverride?: number;
  discountPercent: number;
  advanceBalance: number;
  previousSchool?: string;
  siblingIds: string[];
  guardian: StudentGuardian;
  documents: StudentDocument[];
  activityHistory: StudentActivityLog[];
}

export type AdmissionStage = 'inquiry' | 'pending' | 'approved' | 'rejected' | 'enrolled';

export interface AdmissionApplication {
  id: string;
  applicationNo: string;
  campusId: string;
  stage: AdmissionStage;
  studentName: string;
  gender: 'Male' | 'Female';
  dateOfBirth: string;
  guardianName: string;
  guardianPhone: string;
  address: string;
  previousSchool: string;
  previousPercentage: number;
  desiredClassId: string;
  desiredSectionId: string;
  desiredGroupId: string;
  admissionFee: number;
  monthlyFee: number;
  requestedDiscountPercent: number;
  discountApproved: boolean;
  documentsSubmitted: string[];
  inquiryDate: string;
  notes: string;
  enrolledStudentId?: string;
}

export type AttendanceStatus = 'present' | 'absent' | 'late' | 'leave' | 'holiday';

export interface StudentAttendanceRecord {
  id: string;
  date: string; // YYYY-MM-DD
  campusId: string;
  classId: string;
  sectionId: string;
  studentId: string;
  status: AttendanceStatus;
  remarks?: string;
  markedBy: string;
}

export type StaffAttendanceStatus = 'present' | 'absent' | 'late' | 'early_departure' | 'leave';

export interface StaffAttendanceRecord {
  id: string;
  date: string;
  campusId: string;
  staffId: string;
  status: StaffAttendanceStatus;
  checkIn?: string;
  checkOut?: string;
  remarks?: string;
}

export interface GradingRule {
  id: string;
  grade: string;
  minPercentage: number;
  maxPercentage: number;
  gpa: number;
  remarks: string;
}

export interface ExamSession {
  id: string;
  title: string;
  series: 'Term Exam' | 'Monthly Test Series' | 'Pre-Board' | 'Weekly Quiz';
  academicYearId: string;
  campusId: string;
  startDate: string;
  endDate: string;
  published: boolean;
}

export interface ExamSchedule {
  id: string;
  sessionId: string;
  classId: string;
  groupId: string; // 'all' or specific group
  subjectId: string;
  date: string;
  startTime: string;
  maxMarks: number;
  passingMarks: number;
  teacherId: string;
}

export interface ExamMark {
  id: string;
  scheduleId: string;
  sessionId: string;
  studentId: string;
  subjectId: string;
  classId: string;
  obtainedMarks: number;
  maxMarks: number;
  passingMarks: number;
  isAbsent: boolean;
  remarks?: string;
}

export type FeeEntryType =
  | 'monthly_tuition'
  | 'admission_fee'
  | 'test_session_fee'
  | 'special_charge'
  | 'previous_due'
  | 'discount'
  | 'waiver'
  | 'payment'
  | 'advance_credit'
  | 'advance_applied'
  | 'refund'
  | 'reversal';

export type PaymentMethod =
  | 'Cash / In Hand'
  | 'JazzCash'
  | 'Easypaisa'
  | 'Cash'
  | 'Bank Transfer'
  | 'JazzCash / EasyPaisa'
  | 'Cheque'
  | 'Card';

export interface FeeLedgerEntry {
  id: string;
  studentId: string;
  classId?: string;
  campusId: string;
  date: string;
  billingMonth: string; // YYYY-MM
  type: FeeEntryType;
  description: string;
  amount: number; // Always positive magnitude; accounting logic handles sign by type
  paymentMethod?: PaymentMethod;
  transactionRef?: string;
  receiptNo?: string;
  collectedBy?: string;
  reversedEntryId?: string;
  isReversed?: boolean;
}

export interface OtherIncomeRecord {
  id: string;
  date: string;
  campusId: string;
  category: 'Books & Uniforms' | 'Transport' | 'Lab Fee' | 'Certificate Fee' | 'Other';
  description: string;
  amount: number;
  method: PaymentMethod;
  recordedBy: string;
}

export type ExpenseCategory =
  | 'Payroll'
  | 'Utilities'
  | 'Rent'
  | 'Maintenance'
  | 'Stationery'
  | 'Marketing'
  | 'Miscellaneous';

export interface ExpenseRecord {
  id: string;
  date: string;
  campusId: string;
  category: ExpenseCategory;
  title: string;
  description: string;
  amount: number;
  method: PaymentMethod;
  isRecurring: boolean;
  status: 'approved' | 'pending' | 'rejected';
  attachmentName?: string;
  recordedBy: string;
}

export interface TeacherEvaluationScore {
  month: string; // YYYY-MM
  punctuality: number; // 0-100
  regularity: number; // 0-100
  passingRatio: number; // 0-100
  dailyPerformance: number; // 0-100
  questionnaire: number; // 0-100
  customCriteria: number; // 0-100
  approved: boolean;
  notes?: string;
}

export interface StaffMember {
  id: string;
  employeeNo: string;
  campusId: string;
  firstName: string;
  lastName: string;
  photoUrl: string;
  roleType: 'teacher' | 'admin_staff' | 'accountant' | 'support';
  designation: string;
  department: string;
  phone: string;
  email: string;
  loginPassword?: string;
  joiningDate: string;
  qualification: string;
  monthlySalary: number;
  status: 'active' | 'on_leave' | 'inactive';
  assignedSubjectIds: string[];
  assignedClassIds: string[];
  assignedSectionIds?: string[];
  evaluations: TeacherEvaluationScore[];
  documents: string[];
}

export interface LeaveRequest {
  id: string;
  staffId: string;
  startDate: string;
  endDate: string;
  days: number;
  type: 'Casual' | 'Sick' | 'Annual' | 'Unpaid';
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
}

export interface PayrollRecord {
  id: string;
  staffId: string;
  month: string;
  basicSalary: number;
  allowances: number;
  deductions: number;
  netPaid: number;
  status: 'paid' | 'pending';
  paidDate?: string;
  method?: PaymentMethod;
}

export interface HomeworkAssignment {
  id: string;
  title: string;
  description: string;
  campusId: string;
  classId: string;
  sectionId: string;
  subjectId: string;
  teacherId: string;
  assignedDate: string;
  dueDate: string;
  maxPoints: number;
  submissions: {
    studentId: string;
    status: 'pending' | 'submitted' | 'reviewed' | 'late';
    submittedAt?: string;
    score?: number;
    feedback?: string;
  }[];
}

export type ComplaintCategory =
  | 'Discipline'
  | 'Attendance'
  | 'Academic Performance'
  | 'Homework'
  | 'Behavior'
  | 'Parent Communication'
  | 'Other';

export type ComplaintPriority = 'low' | 'medium' | 'high';

export interface DisciplineRecord {
  id: string;
  studentId: string;
  classId?: string;
  campusId: string;
  date: string;
  type: 'complaint' | 'incident' | 'warning' | 'parent_meeting' | 'counseling' | 'improvement_plan' | 'tarbiyah' | 'achievement';
  complaintCategory?: ComplaintCategory;
  priority?: ComplaintPriority;
  title: string;
  description: string;
  status: 'pending' | 'in_progress' | 'resolved' | 'open' | 'follow_up' | 'recognized';
  followUpDate?: string;
  confidential: boolean;
  recordedBy: string;
  staffNotes: string;
}

export interface NoticeMessage {
  id: string;
  title: string;
  body: string;
  audience: 'all' | 'students' | 'parents' | 'teachers' | 'staff';
  channel: 'Portal Notice' | 'WhatsApp Preview' | 'SMS Preview';
  campusId: string;
  createdAt: string;
  author: string;
  category: 'General' | 'Fee Reminder' | 'Attendance Alert' | 'Test Reminder' | 'Event';
}

export interface AcademyEvent {
  id: string;
  title: string;
  category: 'Sports' | 'Competition' | 'Tarbiyah' | 'PTM' | 'Ceremony';
  date: string;
  time: string;
  venue: string;
  campusId: string;
  description: string;
  registeredStudentIds: string[];
  capacity: number;
  highlights?: string;
}

export interface TeacherPermissions {
  canAddStudent: boolean;
  canEditStudent: boolean;
  canMarkAttendance: boolean;
  canViewFees: boolean;
  canReceiveFee: boolean;
  canSubmitComplaints: boolean;
}

export interface AcademySettings {
  academyName: string;
  tagline: string;
  logoUrl?: string;
  brandingCustomized?: boolean;
  phone: string;
  email: string;
  website: string;
  address: string;
  currencySymbol: string;
  currentSessionId: string;
  receiptPrefix: string;
  receiptFooterNote: string;
  idCardValidity: string;
  lateThresholdMinutes: number;
  defaultMonthlyFee: number;
  maxDiscountPercent: number;
  themeAccent?: 'royal' | 'cyan' | 'purple' | 'emerald';
  teacherPermissions: TeacherPermissions;
  totmWeights: {
    punctuality: number;
    regularity: number;
    passingRatio: number;
    dailyPerformance: number;
    questionnaire: number;
    customCriteria: number;
  };
  notifications: {
    feeReminders: boolean;
    absentAlerts: boolean;
    resultPublishedAlerts: boolean;
  };
}
