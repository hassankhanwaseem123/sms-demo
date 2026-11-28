import { Schema } from 'mongoose';
import { baseFields, registerModel, schemaOptions, schoolRef } from './base';

/* ------------------------------------------------------------------ */
/* Fee heads                                                           */
/* ------------------------------------------------------------------ */
const feeHeadSchema = new Schema(
  {
    schoolId: schoolRef,
    name: { type: String, required: true, trim: true },
    code: { type: String, default: '', uppercase: true },
    type: { type: String, enum: ['oneTime', 'monthly', 'term', 'annual'], default: 'monthly' },
    defaultAmount: { type: Number, default: 0 },
    description: { type: String, default: '' },
    isActive: { type: Boolean, default: true },
    ...baseFields,
  },
  schemaOptions
);
feeHeadSchema.index({ schoolId: 1, name: 1 }, { unique: true });
feeHeadSchema.index({ schoolId: 1, isDeleted: 1 });

export const FeeHead = registerModel('FeeHead', feeHeadSchema);

/* ------------------------------------------------------------------ */
/* Fee structure per class                                             */
/* ------------------------------------------------------------------ */
const feeStructureSchema = new Schema(
  {
    schoolId: schoolRef,
    classId: { type: Schema.Types.ObjectId, ref: 'Class', required: true, index: true },
    academicYearId: { type: Schema.Types.ObjectId, ref: 'AcademicYear', default: null },
    tuition: { type: Number, default: 0 },
    admission: { type: Number, default: 0 },
    exam: { type: Number, default: 0 },
    lab: { type: Number, default: 0 },
    library: { type: Number, default: 0 },
    transport: { type: Number, default: 0 },
    misc: { type: Number, default: 0 },
    frequency: { type: String, enum: ['monthly', 'term', 'annual'], default: 'monthly' },
    siblingDiscountPercent: { type: Number, default: 0 },
    lateFeePerDay: { type: Number, default: 50 },
    dueDay: { type: Number, default: 10 },
    notes: { type: String, default: '' },
    ...baseFields,
  },
  schemaOptions
);
feeStructureSchema.index({ schoolId: 1, classId: 1 }, { unique: true });
feeStructureSchema.index({ schoolId: 1, isDeleted: 1 });

export const FeeStructure = registerModel('FeeStructure', feeStructureSchema);

/* ------------------------------------------------------------------ */
/* Fee vouchers                                                        */
/* ------------------------------------------------------------------ */
const voucherItemSchema = new Schema(
  {
    head: { type: String, required: true },
    amount: { type: Number, required: true, default: 0 },
  },
  { _id: false }
);

const feeVoucherSchema = new Schema(
  {
    schoolId: schoolRef,
    voucherNo: { type: String, required: true },
    studentId: { type: Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    classId: { type: Schema.Types.ObjectId, ref: 'Class', required: true, index: true },
    sectionId: { type: Schema.Types.ObjectId, ref: 'Section', default: null },
    academicYearId: { type: Schema.Types.ObjectId, ref: 'AcademicYear', default: null },
    periodKey: { type: String, required: true, index: true },
    periodLabel: { type: String, required: true },
    items: { type: [voucherItemSchema], default: [] },
    subtotal: { type: Number, default: 0 },
    discount: { type: Number, default: 0 },
    fine: { type: Number, default: 0 },
    arrears: { type: Number, default: 0 },
    total: { type: Number, default: 0 },
    paidAmount: { type: Number, default: 0 },
    dueDate: { type: Date, required: true },
    status: { type: String, enum: ['unpaid', 'partial', 'paid', 'waived'], default: 'unpaid', index: true },
    notes: { type: String, default: '' },
    generatedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    ...baseFields,
  },
  schemaOptions
);
feeVoucherSchema.index({ schoolId: 1, studentId: 1, periodKey: 1 }, { unique: true });
feeVoucherSchema.index({ schoolId: 1, status: 1, dueDate: 1 });
feeVoucherSchema.index({ schoolId: 1, classId: 1, periodKey: 1 });

export const FeeVoucher = registerModel('FeeVoucher', feeVoucherSchema);

/* ------------------------------------------------------------------ */
/* Fee payments                                                        */
/* ------------------------------------------------------------------ */
const feePaymentSchema = new Schema(
  {
    schoolId: schoolRef,
    receiptNo: { type: String, required: true },
    voucherId: { type: Schema.Types.ObjectId, ref: 'FeeVoucher', required: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    amount: { type: Number, required: true },
    discount: { type: Number, default: 0 },
    fine: { type: Number, default: 0 },
    method: { type: String, enum: ['cash', 'bank', 'online', 'cheque'], default: 'cash' },
    reference: { type: String, default: '' },
    paidAt: { type: Date, default: Date.now, index: true },
    receivedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    note: { type: String, default: '' },
    ...baseFields,
  },
  schemaOptions
);
feePaymentSchema.index({ schoolId: 1, receiptNo: 1 }, { unique: true });
feePaymentSchema.index({ schoolId: 1, paidAt: -1 });

export const FeePayment = registerModel('FeePayment', feePaymentSchema);
