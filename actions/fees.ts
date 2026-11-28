'use server';

import { revalidatePath } from 'next/cache';
import { Types } from 'mongoose';
import { connectDB } from '@/lib/db';
import { crudCreate, crudUpdate, crudDelete, requireUser, handleActionError, formToObject } from '@/lib/crud';
import { ActionError } from '@/lib/tenant';
import {
  feeHeadSchema,
  feeStructureSchema,
  generateVoucherSchema,
  collectFeeSchema,
} from '@/lib/validations';
import { monthLabel } from '@/lib/utils';
import {
  FeeHead,
  FeeStructure,
  FeeVoucher,
  FeePayment,
  Student,
  Route,
  Counter,
} from '@/models';
import type { ActionResult } from '@/types';

const FEE_ROLES = ['admin', 'accountant'] as const;

/* ------------------------------------------------------------------ */
/* Heads & structures                                                  */
/* ------------------------------------------------------------------ */
export async function createFeeHead(formData: FormData): Promise<ActionResult> {
  return crudCreate(FeeHead, formData, feeHeadSchema, {
    roles: [...FEE_ROLES],
    permission: 'fees',
    entity: 'Fee head',
  });
}

export async function updateFeeHead(formData: FormData): Promise<ActionResult> {
  return crudUpdate(FeeHead, formData, feeHeadSchema, {
    roles: [...FEE_ROLES],
    permission: 'fees',
    entity: 'Fee head',
  });
}

export async function deleteFeeHead(id: string): Promise<ActionResult> {
  return crudDelete(FeeHead, id, { roles: [...FEE_ROLES], permission: 'fees', entity: 'Fee head' });
}

export async function createFeeStructure(formData: FormData): Promise<ActionResult> {
  return crudCreate(FeeStructure, formData, feeStructureSchema, {
    roles: [...FEE_ROLES],
    permission: 'fees',
    entity: 'Fee structure',
    transform: (data) => ({ ...data, academicYearId: data.academicYearId || null }),
  });
}

export async function updateFeeStructure(formData: FormData): Promise<ActionResult> {
  return crudUpdate(FeeStructure, formData, feeStructureSchema, {
    roles: [...FEE_ROLES],
    permission: 'fees',
    entity: 'Fee structure',
    transform: (data) => ({ ...data, academicYearId: data.academicYearId || null }),
  });
}

export async function deleteFeeStructure(id: string): Promise<ActionResult> {
  return crudDelete(FeeStructure, id, { roles: [...FEE_ROLES], permission: 'fees', entity: 'Fee structure' });
}

/* ------------------------------------------------------------------ */
/* Voucher generation                                                  */
/* ------------------------------------------------------------------ */
export async function generateVouchers(formData: FormData): Promise<ActionResult> {
  try {
    const user = await requireUser([...FEE_ROLES], 'fees');
    if (!user.schoolId) throw new ActionError('No school context');
    const parsed = generateVoucherSchema.safeParse(formToObject(formData));
    if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? 'Invalid input' };
    const { classId, sectionId, month, dueDate, includeArrears, includeOneTime } = parsed.data;

    await connectDB();
    const schoolObjectId = new Types.ObjectId(user.schoolId);

    const studentFilter: Record<string, unknown> = {
      schoolId: schoolObjectId,
      isDeleted: false,
      status: 'active',
    };
    if (classId) studentFilter.classId = new Types.ObjectId(classId);
    if (sectionId) studentFilter.sectionId = new Types.ObjectId(sectionId);

    const [students, structures, routes, existing, arrearsRows] = await Promise.all([
      Student.find(studentFilter).lean(),
      FeeStructure.find({ schoolId: schoolObjectId, isDeleted: false }).lean(),
      Route.find({ schoolId: schoolObjectId, isDeleted: false }).lean(),
      FeeVoucher.find({ schoolId: schoolObjectId, periodKey: month, isDeleted: false }).select('studentId').lean(),
      FeeVoucher.aggregate([
        {
          $match: {
            schoolId: schoolObjectId,
            isDeleted: false,
            periodKey: { $ne: month },
            status: { $in: ['unpaid', 'partial'] },
          },
        },
        {
          $group: {
            _id: '$studentId',
            balance: { $sum: { $subtract: ['$total', '$paidAmount'] } },
          },
        },
      ]),
    ]);

    const structureByClass = new Map(structures.map((s) => [String(s.classId), s]));
    const routeById = new Map(routes.map((r) => [String(r._id), r]));
    const alreadyGenerated = new Set(existing.map((v) => String(v.studentId)));
    const arrearsByStudent = new Map(arrearsRows.map((r) => [String(r._id), Math.max(0, Math.round(r.balance))]));

    const docs: Record<string, unknown>[] = [];
    let skippedNoStructure = 0;

    for (const student of students) {
      if (alreadyGenerated.has(String(student._id))) continue;
      const structure = structureByClass.get(String(student.classId));
      if (!structure) {
        skippedNoStructure += 1;
        continue;
      }

      const route = student.transportRouteId ? routeById.get(String(student.transportRouteId)) : null;
      const items = [
        { head: 'Tuition Fee', amount: structure.tuition ?? 0 },
        { head: 'Exam Fee', amount: includeOneTime ? structure.exam ?? 0 : 0 },
        { head: 'Lab Fee', amount: includeOneTime ? structure.lab ?? 0 : 0 },
        { head: 'Library Fee', amount: includeOneTime ? structure.library ?? 0 : 0 },
        { head: 'Transport Fee', amount: route?.monthlyFee ?? structure.transport ?? 0 },
        { head: 'Other Charges', amount: structure.misc ?? 0 },
        { head: 'Admission Fee', amount: includeOneTime ? structure.admission ?? 0 : 0 },
      ].filter((item) => Number(item.amount) > 0);

      const subtotal = items.reduce((sum, item) => sum + Number(item.amount), 0);
      if (subtotal <= 0) {
        skippedNoStructure += 1;
        continue;
      }

      const siblingPercent = student.siblingIds?.length ? structure.siblingDiscountPercent ?? 0 : 0;
      const discountPercent = Math.min(100, Math.max(student.discountPercent ?? 0, siblingPercent));
      const discount = Math.round((subtotal * discountPercent) / 100);
      const arrears = includeArrears ? arrearsByStudent.get(String(student._id)) ?? 0 : 0;
      const total = Math.max(0, subtotal - discount + arrears);

      docs.push({
        schoolId: schoolObjectId,
        voucherNo: `VCH-${month.replace('-', '')}-${student.admissionNo.replace(/[^a-zA-Z0-9]/g, '')}`,
        studentId: student._id,
        classId: student.classId,
        sectionId: student.sectionId ?? null,
        academicYearId: student.academicYearId ?? null,
        periodKey: month,
        periodLabel: monthLabel(month),
        items,
        subtotal,
        discount,
        fine: 0,
        arrears,
        total,
        paidAmount: 0,
        dueDate,
        status: 'unpaid',
        generatedBy: user.id,
      });
    }

    if (docs.length) {
      await FeeVoucher.insertMany(docs, { ordered: false }).catch((error) => {
        if (error?.code !== 11000 && !error?.writeErrors) throw error;
      });
    }

    revalidatePath('/', 'layout');
    return {
      ok: true,
      message: `${docs.length} voucher(s) generated for ${monthLabel(month)}${
        skippedNoStructure ? ` · ${skippedNoStructure} skipped (no fee structure)` : ''
      }${alreadyGenerated.size ? ` · ${alreadyGenerated.size} already existed` : ''}`,
      data: { generated: docs.length },
    };
  } catch (error) {
    return handleActionError(error);
  }
}

/* ------------------------------------------------------------------ */
/* Collections                                                         */
/* ------------------------------------------------------------------ */
export async function collectFee(formData: FormData): Promise<ActionResult> {
  try {
    const user = await requireUser([...FEE_ROLES], 'fees');
    if (!user.schoolId) throw new ActionError('No school context');
    const parsed = collectFeeSchema.safeParse(formToObject(formData));
    if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? 'Invalid input' };
    await connectDB();

    const voucher = await FeeVoucher.findOne({
      _id: parsed.data.voucherId,
      schoolId: user.schoolId,
      isDeleted: false,
    });
    if (!voucher) throw new ActionError('Voucher not found');
    if (voucher.status === 'paid') throw new ActionError('This voucher is already fully paid');
    if (voucher.status === 'waived') throw new ActionError('This voucher has been waived');

    const newDiscount = (voucher.discount ?? 0) + parsed.data.discount;
    const newFine = (voucher.fine ?? 0) + parsed.data.fine;
    const newTotal = Math.max(0, (voucher.subtotal ?? 0) - newDiscount + newFine + (voucher.arrears ?? 0));
    const balance = newTotal - (voucher.paidAmount ?? 0);
    if (parsed.data.amount > balance + 0.5) {
      throw new ActionError(`Amount exceeds the remaining balance of ${balance.toFixed(0)}`);
    }

    const counter = await Counter.findOneAndUpdate(
      { schoolId: user.schoolId, key: 'receipt' },
      { $inc: { seq: 1 }, $setOnInsert: { schoolId: user.schoolId, key: 'receipt' } },
      { new: true, upsert: true }
    ).lean();
    const receiptNo = `RCPT-${String(counter?.seq ?? 1).padStart(5, '0')}`;

    const payment = await FeePayment.create({
      schoolId: user.schoolId,
      receiptNo,
      voucherId: voucher._id,
      studentId: voucher.studentId,
      amount: parsed.data.amount,
      discount: parsed.data.discount,
      fine: parsed.data.fine,
      method: parsed.data.method,
      reference: parsed.data.reference ?? '',
      note: parsed.data.note ?? '',
      paidAt: new Date(),
      receivedBy: user.id,
    });

    const paidAmount = (voucher.paidAmount ?? 0) + parsed.data.amount;
    const status = paidAmount + 0.5 >= newTotal ? 'paid' : paidAmount > 0 ? 'partial' : 'unpaid';

    await FeeVoucher.updateOne(
      { _id: voucher._id },
      { $set: { discount: newDiscount, fine: newFine, total: newTotal, paidAmount, status } }
    );

    revalidatePath('/', 'layout');
    return {
      ok: true,
      message: `Payment received. Receipt ${receiptNo}`,
      data: { receiptNo, paymentId: String(payment._id), balance: Math.max(0, newTotal - paidAmount) },
    };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function waiveVoucher(id: string): Promise<ActionResult> {
  try {
    const user = await requireUser([...FEE_ROLES], 'fees');
    await connectDB();
    const voucher = await FeeVoucher.findOneAndUpdate(
      { _id: id, schoolId: user.schoolId, isDeleted: false },
      { $set: { status: 'waived', total: 0, paidAmount: 0 } },
      { new: true }
    );
    if (!voucher) throw new ActionError('Voucher not found');
    revalidatePath('/', 'layout');
    return { ok: true, message: 'Voucher waived' };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function deleteVoucher(id: string): Promise<ActionResult> {
  try {
    const user = await requireUser(['admin'], 'fees');
    await connectDB();
    const paid = await FeePayment.exists({ voucherId: id, schoolId: user.schoolId, isDeleted: false });
    if (paid) throw new ActionError('Voucher has payments recorded and cannot be deleted. Waive it instead.');
    await FeeVoucher.findOneAndUpdate(
      { _id: id, schoolId: user.schoolId },
      { $set: { isDeleted: true, deletedAt: new Date() } }
    );
    revalidatePath('/', 'layout');
    return { ok: true, message: 'Voucher deleted' };
  } catch (error) {
    return handleActionError(error);
  }
}

/* ------------------------------------------------------------------ */
/* Read helpers used by client components                              */
/* ------------------------------------------------------------------ */
export async function getVoucherDetail(voucherId: string) {
  const user = await requireUser([...FEE_ROLES], 'fees');
  await connectDB();
  const voucher = await FeeVoucher.findOne({ _id: voucherId, schoolId: user.schoolId }).lean();
  if (!voucher) throw new ActionError('Voucher not found');
  const student = await Student.findOne({ _id: voucher.studentId, schoolId: user.schoolId }).lean();
  const payments = await FeePayment.find({ voucherId, schoolId: user.schoolId, isDeleted: false })
    .sort({ paidAt: -1 })
    .lean();
  return JSON.parse(JSON.stringify({ voucher, student, payments }));
}

export async function getStudentFeeHistory(studentId: string) {
  const user = await requireUser([...FEE_ROLES], 'fees');
  await connectDB();
  const vouchers = await FeeVoucher.find({ schoolId: user.schoolId, studentId, isDeleted: false })
    .sort({ dueDate: -1 })
    .lean();
  const payments = await FeePayment.find({ schoolId: user.schoolId, studentId, isDeleted: false })
    .sort({ paidAt: -1 })
    .lean();
  return JSON.parse(JSON.stringify({ vouchers, payments }));
}
