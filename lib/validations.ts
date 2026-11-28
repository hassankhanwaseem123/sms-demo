import { z } from 'zod';

/* ------------------------------------------------------------------ */
/* Primitives                                                          */
/* ------------------------------------------------------------------ */
const OBJECT_ID = /^[a-f\d]{24}$/i;

export const objectId = z.string().regex(OBJECT_ID, 'Invalid identifier');
export const optionalId = z
  .union([z.string().regex(OBJECT_ID, 'Invalid identifier'), z.literal('')])
  .optional()
  .transform((v) => (v ? v : undefined));

export const requiredString = (label = 'This field') => z.string().trim().min(1, `${label} is required`);
export const optionalString = z.string().trim().optional().default('');

export const boolField = z.preprocess(
  (v) => v === true || v === 'true' || v === 'on' || v === '1',
  z.boolean()
);

/** Preserves `undefined` so PATCH-style updates never reset an existing boolean. */
export const optionalBool = z.preprocess(
  (v) => (v === undefined || v === null ? undefined : v === true || v === 'true' || v === 'on' || v === '1'),
  z.boolean().optional()
);

export const dateField = z.preprocess(
  (v) => (v === '' || v === null || v === undefined ? undefined : v),
  z.coerce.date().optional()
);

export const requiredDate = z.preprocess(
  (v) => (v === '' || v === null || v === undefined ? undefined : v),
  z.coerce.date({ required_error: 'Date is required' })
);

export const numberField = z.coerce.number().min(0).default(0);
export const optionalNumber = z.preprocess(
  (v) => (v === '' || v === null || v === undefined ? undefined : v),
  z.coerce.number().min(0).optional()
);

export const jsonArray = z.preprocess((v) => {
  if (Array.isArray(v)) return v;
  if (typeof v === 'string') {
    if (!v.trim()) return [];
    try {
      const parsed = JSON.parse(v);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return v.split(',').map((s) => s.trim()).filter(Boolean);
    }
  }
  return [];
}, z.array(z.string()).default([]));

export const commaList = z.preprocess((v) => {
  if (Array.isArray(v)) return v;
  if (typeof v === 'string') {
    if (!v.trim()) return [];
    try {
      const parsed = JSON.parse(v);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      /* fall through */
    }
    return v.split(',').map((s) => s.trim()).filter(Boolean);
  }
  return [];
}, z.array(z.string()).default([]));

export const emailField = z
  .string()
  .trim()
  .toLowerCase()
  .email('Enter a valid email')
  .or(z.literal(''))
  .optional()
  .default('');

export const passwordField = z.string().min(6, 'Minimum 6 characters').max(72);

export const idInput = z.object({ id: objectId });

/* ------------------------------------------------------------------ */
/* Platform                                                            */
/* ------------------------------------------------------------------ */
export const schoolSchema = z.object({
  name: requiredString('School name'),
  type: z.enum(['school', 'coaching', 'academy']).default('school'),
  slug: optionalString,
  logo: optionalString,
  address: optionalString,
  city: optionalString,
  country: optionalString,
  phone: optionalString,
  email: emailField,
  website: optionalString,
  planId: optionalId,
  planExpiry: dateField,
  isActive: optionalBool,
});

export const schoolCreateSchema = schoolSchema.extend({
  adminName: requiredString('Admin name'),
  adminEmail: z.string().trim().toLowerCase().email('Enter a valid admin email'),
  adminPassword: optionalString,
});

export const planSchema = z.object({
  name: requiredString('Plan name'),
  description: optionalString,
  price: numberField,
  currency: z.string().default('PKR'),
  billingCycle: z.enum(['monthly', 'quarterly', 'yearly']).default('monthly'),
  durationDays: numberField,
  limitsStudents: numberField,
  limitsTeachers: numberField,
  limitsStorageMb: numberField,
  features: commaList,
  isActive: optionalBool,
});

export const subscriptionSchema = z.object({
  schoolId: objectId,
  planId: objectId,
  amount: numberField,
  startDate: requiredDate,
  endDate: requiredDate,
  status: z.enum(['pending', 'active', 'expired', 'cancelled']).default('active'),
  paymentStatus: z.enum(['unpaid', 'paid', 'refunded']).default('unpaid'),
  method: z.enum(['cash', 'bank', 'online', 'cheque', 'card']).default('online'),
  transactionRef: optionalString,
  notes: optionalString,
});

export const platformNoticeSchema = z.object({
  title: requiredString('Title'),
  body: requiredString('Body'),
  isPinned: optionalBool,
  expiresAt: dateField,
});

/* ------------------------------------------------------------------ */
/* Academic                                                            */
/* ------------------------------------------------------------------ */
export const academicYearSchema = z.object({
  name: requiredString('Session name'),
  startDate: requiredDate,
  endDate: requiredDate,
  isCurrent: optionalBool,
});

export const classSchema = z.object({
  name: requiredString('Class name'),
  numericOrder: numberField,
  academicYearId: optionalId,
  classTeacherId: optionalId,
  description: optionalString,
});

export const sectionSchema = z.object({
  classId: objectId,
  name: requiredString('Section name'),
  capacity: numberField,
  classTeacherId: optionalId,
  room: optionalString,
});

export const subjectSchema = z.object({
  name: requiredString('Subject name'),
  code: optionalString,
  classIds: jsonArray,
  teacherIds: jsonArray,
  isElective: optionalBool,
  maxMarks: numberField,
  passMarks: numberField,
});

export const timetablePeriodSchema = z.object({
  period: z.coerce.number(),
  startTime: z.string().min(1),
  endTime: z.string().min(1),
  subjectId: optionalId,
  teacherId: optionalId,
  room: optionalString,
});

export const timetableSchema = z.object({
  classId: objectId,
  sectionId: objectId,
  day: z.enum(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']),
  periods: z.array(timetablePeriodSchema).default([]),
});

/* ------------------------------------------------------------------ */
/* People                                                              */
/* ------------------------------------------------------------------ */
export const studentSchema = z.object({
  admissionNo: optionalString,
  rollNo: optionalString,
  firstName: requiredString('First name'),
  lastName: optionalString,
  gender: z.enum(['male', 'female', 'other']).default('male'),
  dob: dateField,
  bloodGroup: optionalString,
  photo: optionalString,
  classId: objectId,
  sectionId: optionalId,
  academicYearId: optionalId,
  guardianName: optionalString,
  guardianRelation: optionalString,
  guardianPhone: optionalString,
  guardianEmail: emailField,
  guardianOccupation: optionalString,
  guardianCnic: optionalString,
  address: optionalString,
  city: optionalString,
  phone: optionalString,
  email: emailField,
  previousSchool: optionalString,
  previousClass: optionalString,
  admissionDate: dateField,
  status: z.enum(['active', 'left', 'graduated', 'transferred', 'suspended']).default('active'),
  discountPercent: numberField,
  siblingIds: jsonArray,
  transportRouteId: optionalId,
  hostelRoomId: optionalId,
  emergencyContact: optionalString,
  notes: optionalString,
});

export const teacherSchema = z.object({
  employeeId: optionalString,
  firstName: requiredString('First name'),
  lastName: optionalString,
  gender: z.enum(['male', 'female', 'other']).default('male'),
  dob: dateField,
  phone: optionalString,
  email: emailField,
  photo: optionalString,
  cnic: optionalString,
  address: optionalString,
  qualification: optionalString,
  specialization: optionalString,
  experienceYears: numberField,
  joiningDate: dateField,
  designation: optionalString,
  department: optionalString,
  subjects: jsonArray,
  classes: jsonArray,
  salaryBasic: numberField,
  salaryHouseRent: numberField,
  salaryAllowances: numberField,
  salaryDeductions: numberField,
  status: z.enum(['active', 'inactive', 'resigned']).default('active'),
  notes: optionalString,
});

export const staffSchema = z.object({
  employeeId: optionalString,
  firstName: requiredString('First name'),
  lastName: optionalString,
  gender: z.enum(['male', 'female', 'other']).default('male'),
  phone: optionalString,
  email: emailField,
  photo: optionalString,
  designation: optionalString,
  department: optionalString,
  qualification: optionalString,
  joiningDate: dateField,
  salaryBasic: numberField,
  salaryAllowances: numberField,
  salaryDeductions: numberField,
  status: z.enum(['active', 'inactive', 'resigned']).default('active'),
});

export const userSchema = z.object({
  name: requiredString('Name'),
  email: z.string().trim().toLowerCase().email('Enter a valid email'),
  password: z.string().min(6, 'Minimum 6 characters').max(72).optional().or(z.literal('')),
  role: z.enum(['admin', 'accountant', 'receptionist', 'teacher', 'student', 'parent']),
  phone: optionalString,
  permissions: jsonArray,
  isActive: optionalBool,
});

/* ------------------------------------------------------------------ */
/* Attendance                                                          */
/* ------------------------------------------------------------------ */
export const attendanceSchema = z.object({
  date: requiredDate,
  classId: objectId,
  sectionId: objectId,
  records: z.array(
    z.object({
      studentId: objectId,
      status: z.enum(['present', 'absent', 'late', 'leave']),
      remarks: optionalString,
    })
  ),
});

export const teacherAttendanceSchema = z.object({
  date: requiredDate,
  records: z.array(
    z.object({
      teacherId: objectId,
      status: z.enum(['present', 'absent', 'late', 'leave']),
      checkIn: optionalString,
      checkOut: optionalString,
      remarks: optionalString,
    })
  ),
});

/* ------------------------------------------------------------------ */
/* Fees                                                                */
/* ------------------------------------------------------------------ */
export const feeHeadSchema = z.object({
  name: requiredString('Head name'),
  code: optionalString,
  type: z.enum(['oneTime', 'monthly', 'term', 'annual']).default('monthly'),
  defaultAmount: numberField,
  description: optionalString,
  isActive: optionalBool,
});

export const feeStructureSchema = z.object({
  classId: objectId,
  academicYearId: optionalId,
  tuition: numberField,
  admission: numberField,
  exam: numberField,
  lab: numberField,
  library: numberField,
  transport: numberField,
  misc: numberField,
  frequency: z.enum(['monthly', 'term', 'annual']).default('monthly'),
  siblingDiscountPercent: numberField,
  lateFeePerDay: numberField,
  dueDay: numberField,
  notes: optionalString,
});

export const generateVoucherSchema = z.object({
  classId: optionalId,
  sectionId: optionalId,
  month: z.string().regex(/^\d{4}-\d{2}$/, 'Select a month'),
  dueDate: requiredDate,
  includeArrears: optionalBool,
  includeOneTime: optionalBool,
});

export const collectFeeSchema = z.object({
  voucherId: objectId,
  amount: z.coerce.number().positive('Amount must be greater than zero'),
  discount: numberField,
  fine: numberField,
  method: z.enum(['cash', 'bank', 'online', 'cheque']).default('cash'),
  reference: optionalString,
  note: optionalString,
});

/* ------------------------------------------------------------------ */
/* Exams                                                               */
/* ------------------------------------------------------------------ */
export const examSchema = z.object({
  name: requiredString('Exam name'),
  type: z.enum(['monthly', 'midterm', 'final', 'quiz', 'annual']).default('monthly'),
  academicYearId: optionalId,
  classIds: jsonArray,
  startDate: requiredDate,
  endDate: requiredDate,
  status: z.enum(['scheduled', 'ongoing', 'completed', 'published']).default('scheduled'),
  description: optionalString,
});

export const examScheduleSchema = z.object({
  examId: objectId,
  classId: objectId,
  subjectId: objectId,
  date: requiredDate,
  startTime: optionalString,
  endTime: optionalString,
  totalMarks: numberField,
  passMarks: numberField,
  room: optionalString,
});

export const marksEntrySchema = z.object({
  examId: objectId,
  classId: objectId,
  subjectId: objectId,
  entries: z.array(
    z.object({
      studentId: objectId,
      obtained: z.coerce.number().min(0),
      total: z.coerce.number().min(1),
      isAbsent: z.boolean().optional().default(false),
      remarks: optionalString,
    })
  ),
});

export const gradeScaleSchema = z.object({
  name: requiredString('Scale name'),
  isDefault: optionalBool,
  ranges: z.preprocess(
    (v) => {
      if (typeof v === 'string') {
        try {
          return JSON.parse(v);
        } catch {
          return [];
        }
      }
      return v;
    },
    z
      .array(
        z.object({
          grade: requiredString('Grade'),
          min: z.coerce.number(),
          max: z.coerce.number(),
          point: z.coerce.number(),
          remark: optionalString,
        })
      )
      .min(1, 'At least one grade range is required')
  ),
});

/* ------------------------------------------------------------------ */
/* Finance & payroll                                                   */
/* ------------------------------------------------------------------ */
export const salaryGenerateSchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/, 'Select a month'),
  staffType: z.enum(['teacher', 'staff', 'all']).default('all'),
  bonusPercent: numberField,
});

export const expenseSchema = z.object({
  title: requiredString('Title'),
  category: requiredString('Category'),
  amount: z.coerce.number().positive('Amount must be greater than zero'),
  date: dateField,
  method: z.enum(['cash', 'bank', 'online', 'cheque']).default('cash'),
  paidTo: optionalString,
  reference: optionalString,
  note: optionalString,
});

export const incomeSchema = z.object({
  title: requiredString('Title'),
  category: requiredString('Category'),
  amount: z.coerce.number().positive('Amount must be greater than zero'),
  date: dateField,
  method: z.enum(['cash', 'bank', 'online', 'cheque']).default('cash'),
  source: optionalString,
  reference: optionalString,
  note: optionalString,
});

/* ------------------------------------------------------------------ */
/* Library, transport, hostel                                          */
/* ------------------------------------------------------------------ */
export const bookSchema = z.object({
  title: requiredString('Title'),
  author: optionalString,
  isbn: optionalString,
  category: optionalString,
  publisher: optionalString,
  copiesTotal: numberField,
  shelf: optionalString,
  price: numberField,
  isActive: optionalBool,
});

export const bookIssueSchema = z.object({
  bookId: objectId,
  borrowerType: z.enum(['student', 'teacher']).default('student'),
  borrowerId: objectId,
  dueDate: requiredDate,
  remarks: optionalString,
});

export const routeSchema = z.object({
  name: requiredString('Route name'),
  vehicleId: optionalId,
  driverName: optionalString,
  driverPhone: optionalString,
  monthlyFee: numberField,
  isActive: optionalBool,
  stops: z.preprocess(
    (v) => {
      if (typeof v === 'string') {
        try {
          return JSON.parse(v);
        } catch {
          return [];
        }
      }
      return v;
    },
    z
      .array(
        z.object({
          name: requiredString('Stop'),
          pickupTime: optionalString,
          dropTime: optionalString,
          monthlyFee: numberField,
        })
      )
      .default([])
  ),
});

export const vehicleSchema = z.object({
  number: requiredString('Vehicle number'),
  model: optionalString,
  capacity: numberField,
  driverName: optionalString,
  driverPhone: optionalString,
  conductorName: optionalString,
  insuranceExpiry: dateField,
  status: z.enum(['active', 'maintenance', 'retired']).default('active'),
});

export const hostelRoomSchema = z.object({
  roomNo: requiredString('Room number'),
  block: optionalString,
  floor: numberField,
  capacity: numberField,
  monthlyFee: numberField,
  warden: optionalString,
});

/* ------------------------------------------------------------------ */
/* Communication & content                                             */
/* ------------------------------------------------------------------ */
export const homeworkSchema = z.object({
  classId: objectId,
  sectionId: optionalId,
  subjectId: objectId,
  teacherId: optionalId,
  title: requiredString('Title'),
  description: optionalString,
  dueDate: requiredDate,
  maxMarks: numberField,
  status: z.enum(['open', 'closed']).default('open'),
  attachmentUrl: optionalString,
  attachmentName: optionalString,
});

export const submissionSchema = z.object({
  homeworkId: objectId,
  text: optionalString,
  fileUrl: optionalString,
  fileName: optionalString,
});

export const gradeSubmissionSchema = z.object({
  submissionId: objectId,
  marks: z.coerce.number().min(0),
  feedback: optionalString,
});

export const materialSchema = z.object({
  classId: objectId,
  sectionId: optionalId,
  subjectId: objectId,
  teacherId: optionalId,
  title: requiredString('Title'),
  description: optionalString,
  type: z.enum(['pdf', 'link', 'video', 'note']).default('pdf'),
  url: requiredString('URL'),
});

export const noticeSchema = z.object({
  title: requiredString('Title'),
  body: requiredString('Body'),
  audience: z.enum(['all', 'teachers', 'students', 'parents', 'class']).default('all'),
  classId: optionalId,
  isPinned: optionalBool,
  expiresAt: dateField,
});

export const eventSchema = z.object({
  title: requiredString('Title'),
  description: optionalString,
  startDate: requiredDate,
  endDate: dateField,
  type: z.enum(['event', 'exam', 'meeting', 'sports', 'holiday']).default('event'),
  location: optionalString,
  audience: z.enum(['all', 'teachers', 'students', 'parents']).default('all'),
});

export const holidaySchema = z.object({
  title: requiredString('Title'),
  startDate: requiredDate,
  endDate: requiredDate,
  description: optionalString,
});

export const leaveRequestSchema = z.object({
  fromDate: requiredDate,
  toDate: requiredDate,
  reason: requiredString('Reason'),
});

export const messageSchema = z.object({
  audience: z.enum(['user', 'class', 'role', 'all']).default('user'),
  toUserIds: jsonArray,
  classId: optionalId,
  role: optionalString,
  subject: requiredString('Subject'),
  body: requiredString('Body'),
});

export const complaintSchema = z.object({
  subject: requiredString('Subject'),
  description: requiredString('Description'),
  against: optionalString,
});

export const complaintReviewSchema = z.object({
  id: objectId,
  status: z.enum(['open', 'in_review', 'resolved', 'rejected']),
  response: optionalString,
});

/* ------------------------------------------------------------------ */
/* Settings                                                            */
/* ------------------------------------------------------------------ */
export const schoolSettingsSchema = z.object({
  name: requiredString('School name'),
  logo: optionalString,
  address: optionalString,
  city: optionalString,
  country: optionalString,
  phone: optionalString,
  email: emailField,
  website: optionalString,
  currency: z.string().default('PKR'),
  timezone: optionalString,
  receiptHeader: optionalString,
  receiptFooter: optionalString,
  lateFeePerDay: numberField,
  feeDueDay: numberField,
  attendanceThreshold: numberField,
  sessionLabel: optionalString,
});

export const platformSettingsSchema = z.object({
  platformName: requiredString('Platform name'),
  supportEmail: emailField,
  supportPhone: optionalString,
  defaultCurrency: z.string().default('PKR'),
  trialDays: numberField,
  allowSelfSignup: optionalBool,
  maintenanceMode: optionalBool,
  smsEnabled: optionalBool,
  whatsappEnabled: optionalBool,
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z.string().min(6, 'Minimum 6 characters'),
    confirmPassword: z.string().min(6, 'Confirm your password'),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const importStudentsSchema = z.object({
  classId: objectId,
  sectionId: optionalId,
  rows: z.array(
    z.object({
      firstName: z.string().min(1),
      lastName: z.string().optional().default(''),
      gender: z.string().optional().default('male'),
      guardianName: z.string().optional().default(''),
      guardianPhone: z.string().optional().default(''),
      email: z.string().optional().default(''),
      dob: z.string().optional().default(''),
    })
  ),
});
