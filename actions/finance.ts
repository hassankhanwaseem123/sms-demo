'use server';

import { revalidatePath } from 'next/cache';
import { connectDB } from '@/lib/db';
import { requireUser, handleActionError, formToObject, zodToResult, crudCreate, crudUpdate, crudDelete } from '@/lib/crud';
import { ActionError } from '@/lib/tenant';
import { salaryGenerateSchema, expenseSchema, incomeSchema } from '@/lib/validations';
import { monthLabel } from '@/lib/utils';
import { Salary, Payslip, Teacher, Staff, Expense, Income } from '@/models';
import type { ActionResult } from '@/types';

/* ------------------------------------------------------------------ */
/* Payroll                                                             */
/* ------------------------------------------------------------------ */
export async function generateSalaries(formData: FormData): Promise<ActionResult> {
  try {
    const user = await requireUser(['admin', 'accountant'], 'payroll');
    if (!user.schoolId) throw new ActionError('No school context');
    const parsed = salaryGenerateSchema.safeParse(formToObject(formData));
    if (!parsed.success) return zodToResult(parsed.error);
    await connectDB();
    const { month, staffType, bonusPercent } = parsed.data;

    const [teachers, staff] = await Promise.all([
      staffType === 'staff'
        ? Promise.resolve([])
        : Teacher.find({ schoolId: user.schoolId, isDeleted: false, status: 'active' }).lean(),
      staffType === 'teacher'
        ? Promise.resolve([])
        : Staff.find({ schoolId: user.schoolId, isDeleted: false, status: 'active' }).lean(),
    ]);

    let created = 0;
    let skipped = 0;

    const processRow = async (row: {
      id: string;
      type: 'teacher' | 'staff';
      name: string;
      basic: number;
      allowances: number;
      deductions: number;
    }) => {
      const existing = await Salary.findOne({
        schoolId: user.schoolId,
        staffType: row.type,
        staffId: row.id,
        month,
      });
      if (existing?.status === 'paid') {
        skipped += 1;
        return;
      }
      const bonus = Math.round((row.basic * bonusPercent) / 100);
      const net = Math.max(0, row.basic + row.allowances + bonus - row.deductions);
      const salary = await Salary.findOneAndUpdate(
        { schoolId: user.schoolId, staffType: row.type, staffId: row.id, month },
        {
          $set: {
            staffName: row.name,
            basic: row.basic,
            allowances: row.allowances,
            bonus,
            deductions: row.deductions,
            net,
            status: 'pending',
            isDeleted: false,
            deletedAt: null,
            generatedBy: user.id,
          },
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
      await Payslip.findOneAndUpdate(
        { schoolId: user.schoolId, salaryId: salary._id },
        {
          $set: {
            staffType: row.type,
            staffId: row.id,
            staffName: row.name,
            month,
            basic: row.basic,
            allowances: row.allowances,
            bonus,
            deductions: row.deductions,
            net,
            generatedAt: new Date(),
            isDeleted: false,
            deletedAt: null,
          },
        },
        { upsert: true }
      );
      created += 1;
    };

    for (const teacher of teachers) {
      await processRow({
        id: String(teacher._id),
        type: 'teacher',
        name: `${teacher.firstName} ${teacher.lastName ?? ''}`.trim(),
        basic: teacher.salary?.basic ?? 0,
        allowances: (teacher.salary?.houseRent ?? 0) + (teacher.salary?.allowances ?? 0),
        deductions: teacher.salary?.deductions ?? 0,
      });
    }
    for (const member of staff) {
      await processRow({
        id: String(member._id),
        type: 'staff',
        name: `${member.firstName} ${member.lastName ?? ''}`.trim(),
        basic: member.salary?.basic ?? 0,
        allowances: member.salary?.allowances ?? 0,
        deductions: member.salary?.deductions ?? 0,
      });
    }

    revalidatePath('/', 'layout');
    return {
      ok: true,
      message: `${created} salary record(s) generated for ${monthLabel(month)}${skipped ? ` · ${skipped} already paid` : ''}`,
    };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function markSalaryPaid(id: string): Promise<ActionResult> {
  try {
    const user = await requireUser(['admin', 'accountant'], 'payroll');
    await connectDB();
    const salary = await Salary.findOneAndUpdate(
      { _id: id, schoolId: user.schoolId },
      { $set: { status: 'paid', paidAt: new Date() } },
      { new: true }
    );
    if (!salary) throw new ActionError('Salary record not found', 404);
    revalidatePath('/', 'layout');
    return { ok: true, message: `Salary marked paid for ${salary.staffName}` };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function deleteSalary(id: string): Promise<ActionResult> {
  try {
    const user = await requireUser(['admin'], 'payroll');
    await connectDB();
    const salary = await Salary.findOneAndUpdate(
      { _id: id, schoolId: user.schoolId },
      { $set: { isDeleted: true, deletedAt: new Date() } }
    );
    if (!salary) throw new ActionError('Salary record not found', 404);
    await Payslip.updateOne({ salaryId: id }, { $set: { isDeleted: true, deletedAt: new Date() } });
    revalidatePath('/', 'layout');
    return { ok: true, message: 'Salary record removed' };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function getPayslip(salaryId: string) {
  const user = await requireUser(['admin', 'accountant', 'teacher']);
  await connectDB();
  const salary = await Salary.findOne({ _id: salaryId, schoolId: user.schoolId }).lean();
  if (!salary) throw new ActionError('Salary not found', 404);
  if (user.role === 'teacher' && user.teacherId !== String(salary.staffId)) {
    throw new ActionError('You can only view your own payslip', 403);
  }
  return JSON.parse(JSON.stringify(salary));
}

/* ------------------------------------------------------------------ */
/* Expenses & income                                                   */
/* ------------------------------------------------------------------ */
export async function createExpense(formData: FormData): Promise<ActionResult> {
  return crudCreate(Expense, formData, expenseSchema, {
    roles: ['admin', 'accountant'],
    permission: 'finance',
    entity: 'Expense',
  });
}

export async function updateExpense(formData: FormData): Promise<ActionResult> {
  return crudUpdate(Expense, formData, expenseSchema, {
    roles: ['admin', 'accountant'],
    permission: 'finance',
    entity: 'Expense',
  });
}

export async function deleteExpense(id: string): Promise<ActionResult> {
  return crudDelete(Expense, id, {
    roles: ['admin', 'accountant'],
    permission: 'finance',
    entity: 'Expense',
  });
}

export async function createIncome(formData: FormData): Promise<ActionResult> {
  return crudCreate(Income, formData, incomeSchema, {
    roles: ['admin', 'accountant'],
    permission: 'finance',
    entity: 'Income entry',
  });
}

export async function updateIncome(formData: FormData): Promise<ActionResult> {
  return crudUpdate(Income, formData, incomeSchema, {
    roles: ['admin', 'accountant'],
    permission: 'finance',
    entity: 'Income entry',
  });
}

export async function deleteIncome(id: string): Promise<ActionResult> {
  return crudDelete(Income, id, {
    roles: ['admin', 'accountant'],
    permission: 'finance',
    entity: 'Income entry',
  });
}
