export const APP_NAME = 'SchoolPro';
export const APP_TAGLINE = 'Multi-tenant school & coaching management';

export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;

export const PERIODS = [
  { period: 1, startTime: '08:00', endTime: '08:45' },
  { period: 2, startTime: '08:45', endTime: '09:30' },
  { period: 3, startTime: '09:30', endTime: '10:15' },
  { period: 4, startTime: '10:45', endTime: '11:30' },
  { period: 5, startTime: '11:30', endTime: '12:15' },
  { period: 6, startTime: '12:15', endTime: '13:00' },
  { period: 7, startTime: '14:00', endTime: '14:45' },
  { period: 8, startTime: '14:45', endTime: '15:30' },
] as const;

export const SCHOOL_TYPES = [
  { value: 'school', label: 'School' },
  { value: 'coaching', label: 'Coaching' },
  { value: 'academy', label: 'Academy' },
] as const;

export const ROLES = [
  { value: 'admin', label: 'School Admin' },
  { value: 'accountant', label: 'Accountant' },
  { value: 'receptionist', label: 'Receptionist' },
  { value: 'teacher', label: 'Teacher' },
  { value: 'student', label: 'Student' },
  { value: 'parent', label: 'Parent' },
] as const;

export const ADMIN_PERMISSIONS = [
  'students',
  'teachers',
  'academics',
  'attendance',
  'fees',
  'exams',
  'payroll',
  'finance',
  'library',
  'transport',
  'communication',
  'reports',
  'users',
  'settings',
] as const;

export type AdminPermission = (typeof ADMIN_PERMISSIONS)[number];

export const ATTENDANCE_STATUSES = ['present', 'absent', 'late', 'leave'] as const;
export const PAYMENT_METHODS = ['cash', 'bank', 'online', 'cheque'] as const;
export const EXAM_TYPES = ['monthly', 'midterm', 'final', 'quiz', 'annual'] as const;
export const FEE_STATUSES = ['unpaid', 'partial', 'paid', 'waived'] as const;
export const STUDENT_STATUSES = ['active', 'left', 'graduated', 'transferred', 'suspended'] as const;
export const NOTICE_AUDIENCES = ['all', 'teachers', 'students', 'parents', 'class', 'platform'] as const;
export const COMPLAINT_STATUSES = ['open', 'in_review', 'resolved', 'rejected'] as const;
export const LEAVE_STATUSES = ['pending', 'approved', 'rejected'] as const;
export const BOOK_ISSUE_STATUSES = ['issued', 'returned', 'overdue', 'lost'] as const;

export const DEFAULT_GRADE_RANGES = [
  { grade: 'A+', min: 90, max: 100, point: 4.0, remark: 'Outstanding' },
  { grade: 'A', min: 80, max: 89.99, point: 3.7, remark: 'Excellent' },
  { grade: 'B', min: 70, max: 79.99, point: 3.3, remark: 'Very Good' },
  { grade: 'C', min: 60, max: 69.99, point: 3.0, remark: 'Good' },
  { grade: 'D', min: 50, max: 59.99, point: 2.5, remark: 'Satisfactory' },
  { grade: 'E', min: 40, max: 49.99, point: 2.0, remark: 'Needs Improvement' },
  { grade: 'F', min: 0, max: 39.99, point: 0, remark: 'Fail' },
];

export const CURRENCIES = ['PKR', 'INR', 'USD', 'AED', 'GBP', 'EUR', 'SAR'] as const;
