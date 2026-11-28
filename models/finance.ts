import { Schema } from 'mongoose';
import { baseFields, registerModel, schemaOptions, schoolRef } from './base';

/* ------------------------------------------------------------------ */
/* Salary generation                                                   */
/* ------------------------------------------------------------------ */
const salarySchema = new Schema(
  {
    schoolId: schoolRef,
    staffType: { type: String, enum: ['teacher', 'staff'], required: true },
    staffId: { type: Schema.Types.ObjectId, required: true, index: true },
    staffName: { type: String, default: '' },
    month: { type: String, required: true, index: true },
    basic: { type: Number, default: 0 },
    allowances: { type: Number, default: 0 },
    bonus: { type: Number, default: 0 },
    deductions: { type: Number, default: 0 },
    net: { type: Number, default: 0 },
    status: { type: String, enum: ['pending', 'paid'], default: 'pending', index: true },
    paidAt: { type: Date, default: null },
    note: { type: String, default: '' },
    generatedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    ...baseFields,
  },
  schemaOptions
);
salarySchema.index({ schoolId: 1, staffType: 1, staffId: 1, month: 1 }, { unique: true });
salarySchema.index({ schoolId: 1, month: 1, status: 1 });

export const Salary = registerModel('Salary', salarySchema);

/* ------------------------------------------------------------------ */
/* Payslips                                                            */
/* ------------------------------------------------------------------ */
const payslipSchema = new Schema(
  {
    schoolId: schoolRef,
    salaryId: { type: Schema.Types.ObjectId, ref: 'Salary', required: true, index: true },
    staffType: { type: String, enum: ['teacher', 'staff'], required: true },
    staffId: { type: Schema.Types.ObjectId, required: true },
    staffName: { type: String, default: '' },
    month: { type: String, required: true },
    basic: { type: Number, default: 0 },
    allowances: { type: Number, default: 0 },
    bonus: { type: Number, default: 0 },
    deductions: { type: Number, default: 0 },
    net: { type: Number, default: 0 },
    generatedAt: { type: Date, default: Date.now },
    ...baseFields,
  },
  schemaOptions
);
payslipSchema.index({ schoolId: 1, salaryId: 1 }, { unique: true });

export const Payslip = registerModel('Payslip', payslipSchema);

/* ------------------------------------------------------------------ */
/* Expenses                                                            */
/* ------------------------------------------------------------------ */
const expenseSchema = new Schema(
  {
    schoolId: schoolRef,
    title: { type: String, required: true, trim: true },
    category: { type: String, required: true, index: true },
    amount: { type: Number, required: true },
    date: { type: Date, default: Date.now, index: true },
    method: { type: String, enum: ['cash', 'bank', 'online', 'cheque'], default: 'cash' },
    paidTo: { type: String, default: '' },
    reference: { type: String, default: '' },
    note: { type: String, default: '' },
    recordedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    ...baseFields,
  },
  schemaOptions
);
expenseSchema.index({ schoolId: 1, date: -1 });

export const Expense = registerModel('Expense', expenseSchema);

/* ------------------------------------------------------------------ */
/* Other income                                                        */
/* ------------------------------------------------------------------ */
const incomeSchema = new Schema(
  {
    schoolId: schoolRef,
    title: { type: String, required: true, trim: true },
    category: { type: String, required: true, index: true },
    amount: { type: Number, required: true },
    date: { type: Date, default: Date.now, index: true },
    method: { type: String, enum: ['cash', 'bank', 'online', 'cheque'], default: 'cash' },
    source: { type: String, default: '' },
    reference: { type: String, default: '' },
    note: { type: String, default: '' },
    recordedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    ...baseFields,
  },
  schemaOptions
);
incomeSchema.index({ schoolId: 1, date: -1 });

export const Income = registerModel('Income', incomeSchema);
