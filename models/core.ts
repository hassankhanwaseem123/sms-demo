import { Schema } from 'mongoose';
import { Mixed, baseFields, registerModel, schemaOptions } from './base';

/* ------------------------------------------------------------------ */
/* School / tenant                                                     */
/* ------------------------------------------------------------------ */
const schoolSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    type: { type: String, enum: ['school', 'coaching', 'academy'], default: 'school', index: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    subdomain: { type: String, lowercase: true, trim: true, default: null },
    logo: { type: String, default: null },
    address: { type: String, default: '' },
    city: { type: String, default: '' },
    country: { type: String, default: '' },
    phone: { type: String, default: '' },
    email: { type: String, lowercase: true, trim: true, default: '' },
    website: { type: String, default: '' },
    planId: { type: Schema.Types.ObjectId, ref: 'Plan', default: null },
    planStatus: { type: String, enum: ['trial', 'active', 'suspended', 'expired'], default: 'trial', index: true },
    planExpiry: { type: Date, default: null },
    isActive: { type: Boolean, default: true, index: true },
    settings: {
      currency: { type: String, default: 'PKR' },
      timezone: { type: String, default: 'Asia/Karachi' },
      receiptHeader: { type: String, default: '' },
      receiptFooter: { type: String, default: 'Thank you. Please retain this receipt.' },
      lateFeePerDay: { type: Number, default: 50 },
      feeDueDay: { type: Number, default: 10 },
      attendanceThreshold: { type: Number, default: 75 },
      sessionLabel: { type: String, default: '' },
      gradingScaleId: { type: Schema.Types.ObjectId, ref: 'GradeScale', default: null },
    },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    ...baseFields,
  },
  schemaOptions
);
schoolSchema.index({ name: 'text' });
schoolSchema.index({ isDeleted: 1, isActive: 1 });

export const School = registerModel('School', schoolSchema);

/* ------------------------------------------------------------------ */
/* Subscription plans                                                  */
/* ------------------------------------------------------------------ */
const planSchema = new Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    description: { type: String, default: '' },
    price: { type: Number, required: true, default: 0 },
    currency: { type: String, default: 'PKR' },
    billingCycle: { type: String, enum: ['monthly', 'quarterly', 'yearly'], default: 'monthly' },
    durationDays: { type: Number, default: 30 },
    limits: {
      students: { type: Number, default: 500 },
      teachers: { type: Number, default: 50 },
      storageMb: { type: Number, default: 2048 },
    },
    features: { type: [String], default: [] },
    isActive: { type: Boolean, default: true },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
  },
  schemaOptions
);

export const Plan = registerModel('Plan', planSchema);

/* ------------------------------------------------------------------ */
/* Subscription / invoices                                             */
/* ------------------------------------------------------------------ */
const subscriptionSchema = new Schema(
  {
    schoolId: { type: Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    planId: { type: Schema.Types.ObjectId, ref: 'Plan', required: true },
    invoiceNo: { type: String, required: true },
    amount: { type: Number, required: true, default: 0 },
    currency: { type: String, default: 'PKR' },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    status: { type: String, enum: ['pending', 'active', 'expired', 'cancelled'], default: 'pending', index: true },
    paymentStatus: { type: String, enum: ['unpaid', 'paid', 'refunded'], default: 'unpaid', index: true },
    method: { type: String, enum: ['cash', 'bank', 'online', 'cheque', 'card'], default: 'online' },
    transactionRef: { type: String, default: '' },
    paidAt: { type: Date, default: null },
    notes: { type: String, default: '' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    ...baseFields,
  },
  schemaOptions
);
subscriptionSchema.index({ schoolId: 1, createdAt: -1 });
subscriptionSchema.index({ invoiceNo: 1, schoolId: 1 }, { unique: true });

export const Subscription = registerModel('Subscription', subscriptionSchema);

/* ------------------------------------------------------------------ */
/* Users / login accounts                                              */
/* ------------------------------------------------------------------ */
const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: ['superadmin', 'admin', 'accountant', 'receptionist', 'teacher', 'student', 'parent'],
      required: true,
      index: true,
    },
    schoolId: { type: Schema.Types.ObjectId, ref: 'School', default: null, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: 'Student', default: null },
    teacherId: { type: Schema.Types.ObjectId, ref: 'Teacher', default: null },
    permissions: { type: [String], default: [] },
    phone: { type: String, default: '' },
    avatar: { type: String, default: null },
    isActive: { type: Boolean, default: true, index: true },
    mustChangePassword: { type: Boolean, default: false },
    lastLogin: { type: Date, default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    ...baseFields,
  },
  schemaOptions
);
userSchema.index({ schoolId: 1, role: 1, isDeleted: 1 });
userSchema.index({ schoolId: 1, email: 1 });

export const User = registerModel('User', userSchema);

/* ------------------------------------------------------------------ */
/* Settings (platform row uses schoolId: null)                         */
/* ------------------------------------------------------------------ */
const settingSchema = new Schema(
  {
    schoolId: { type: Schema.Types.ObjectId, ref: 'School', default: null, index: true },
    platformName: { type: String, default: 'SchoolPro' },
    supportEmail: { type: String, default: 'support@schoolpro.dev' },
    supportPhone: { type: String, default: '' },
    defaultCurrency: { type: String, default: 'PKR' },
    trialDays: { type: Number, default: 14 },
    allowSelfSignup: { type: Boolean, default: false },
    maintenanceMode: { type: Boolean, default: false },
    smsEnabled: { type: Boolean, default: false },
    whatsappEnabled: { type: Boolean, default: false },
    meta: { type: Mixed, default: {} },
  },
  schemaOptions
);
settingSchema.index({ schoolId: 1 }, { unique: true, sparse: true });

export const Setting = registerModel('Setting', settingSchema);

/* ------------------------------------------------------------------ */
/* Audit logs                                                          */
/* ------------------------------------------------------------------ */
const auditLogSchema = new Schema(
  {
    schoolId: { type: Schema.Types.ObjectId, ref: 'School', default: null, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    userEmail: { type: String, default: '' },
    action: { type: String, required: true, index: true },
    entity: { type: String, default: '' },
    entityId: { type: String, default: '' },
    meta: { type: Mixed, default: {} },
    ip: { type: String, default: '' },
    userAgent: { type: String, default: '' },
    impersonatedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);
auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ schoolId: 1, createdAt: -1 });

export const AuditLog = registerModel('AuditLog', auditLogSchema);

/* ------------------------------------------------------------------ */
/* Atomic sequence counter (admission no, voucher no, receipt no)      */
/* ------------------------------------------------------------------ */
const counterSchema = new Schema(
  {
    schoolId: { type: Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    key: { type: String, required: true },
    seq: { type: Number, default: 0 },
  },
  { timestamps: true }
);
counterSchema.index({ schoolId: 1, key: 1 }, { unique: true });

export const Counter = registerModel('Counter', counterSchema);

export async function nextSequence(schoolId: string | Schema.Types.ObjectId, key: string, start = 1) {
  const doc = await Counter.findOneAndUpdate(
    { schoolId, key },
    { $inc: { seq: 1 }, $setOnInsert: { schoolId, key } },
    { new: true, upsert: true }
  ).lean();
  const seq = doc?.seq ?? start;
  return start === 1 ? seq : seq + (start - 1);
}
