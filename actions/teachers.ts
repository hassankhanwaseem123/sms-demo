'use server';

import { revalidatePath } from 'next/cache';
import { connectDB } from '@/lib/db';
import { requireUser, handleActionError, formToObject, zodToResult, crudCreate, crudUpdate, crudDelete } from '@/lib/crud';
import { ActionError } from '@/lib/tenant';
import { teacherSchema, staffSchema } from '@/lib/validations';
import { createLoginAccount, teacherEmail, resetAccountPassword } from '@/lib/accounts';
import { nextSequence } from '@/models/core';
import { writeAudit } from '@/lib/audit';
import { School, Teacher, Staff, User } from '@/models';
import type { ActionResult } from '@/types';

async function generateEmployeeId(schoolId: string) {
  const seq = await nextSequence(schoolId, 'employee', 1);
  return `EMP-${String(seq).padStart(4, '0')}`;
}

function teacherPayload(data: Record<string, any>) {
  return {
    firstName: data.firstName,
    lastName: data.lastName,
    gender: data.gender,
    dob: data.dob ?? null,
    phone: data.phone,
    email: data.email,
    photo: data.photo || null,
    cnic: data.cnic,
    address: data.address,
    qualification: data.qualification,
    specialization: data.specialization,
    experienceYears: data.experienceYears,
    joiningDate: data.joiningDate ?? new Date(),
    designation: data.designation || 'Teacher',
    department: data.department || 'Academics',
    subjects: data.subjects,
    classes: data.classes,
    salary: {
      basic: data.salaryBasic,
      houseRent: data.salaryHouseRent,
      allowances: data.salaryAllowances,
      deductions: data.salaryDeductions,
    },
    status: data.status,
    notes: data.notes,
  };
}

export async function createTeacher(formData: FormData): Promise<ActionResult> {
  try {
    const user = await requireUser(['admin'], 'teachers');
    if (!user.schoolId) throw new ActionError('No school context');
    const parsed = teacherSchema.safeParse(formToObject(formData));
    if (!parsed.success) return zodToResult(parsed.error);
    await connectDB();

    const data = parsed.data;
    const school = await School.findById(user.schoolId).lean();
    const employeeId = data.employeeId?.trim() || (await generateEmployeeId(user.schoolId));
    const email = data.email || teacherEmail(employeeId, school?.slug ?? 'school');
    if (await User.exists({ email })) throw new ActionError(`A login account already exists for ${email}`);
    if (await Teacher.exists({ schoolId: user.schoolId, employeeId })) {
      throw new ActionError(`Employee id ${employeeId} already exists`);
    }

    const teacher = await Teacher.create({
      schoolId: user.schoolId,
      employeeId,
      ...teacherPayload(data),
      email,
    });

    const account = await createLoginAccount({
      name: `${data.firstName} ${data.lastName}`.trim(),
      email,
      role: 'teacher',
      schoolId: user.schoolId,
      teacherId: String(teacher._id),
      createdBy: user.id,
    });
    await Teacher.updateOne({ _id: teacher._id }, { $set: { userId: account.user._id, email } });

    await writeAudit({
      user,
      action: 'CREATE_TEACHER',
      entity: 'Teacher',
      entityId: String(teacher._id),
      meta: { employeeId, email },
    });
    revalidatePath('/', 'layout');
    return {
      ok: true,
      message: `Teacher added. Login: ${email} / ${account.password}`,
      data: { employeeId, email, password: account.password, teacherId: String(teacher._id) },
    };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function updateTeacher(formData: FormData): Promise<ActionResult> {
  try {
    const user = await requireUser(['admin'], 'teachers');
    if (!user.schoolId) throw new ActionError('No school context');
    const raw = formToObject(formData);
    const id = raw.id;
    delete raw.id;
    if (!id) throw new ActionError('Teacher id missing');
    const parsed = teacherSchema.safeParse(raw);
    if (!parsed.success) return zodToResult(parsed.error);
    await connectDB();

    const data = parsed.data;
    const existing = await Teacher.findOne({ _id: id, schoolId: user.schoolId, isDeleted: false });
    if (!existing) throw new ActionError('Teacher not found', 404);

    const update: Record<string, unknown> = teacherPayload(data);
    if (data.employeeId) update.employeeId = data.employeeId;
    if (data.email && data.email !== existing.email) {
      const duplicate = await User.exists({ email: data.email, _id: { $ne: existing.userId } });
      if (duplicate) throw new ActionError('This email is already used by another account');
      update.email = data.email;
      if (existing.userId) await User.updateOne({ _id: existing.userId }, { $set: { email: data.email } });
    }

    await Teacher.updateOne({ _id: id }, { $set: update }, { runValidators: true });
    if (existing.userId) {
      await User.updateOne(
        { _id: existing.userId },
        { $set: { name: `${data.firstName} ${data.lastName}`.trim() } }
      );
    }

    await writeAudit({ user, action: 'UPDATE_TEACHER', entity: 'Teacher', entityId: id });
    revalidatePath('/', 'layout');
    return { ok: true, message: 'Teacher updated successfully' };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function deleteTeacher(id: string): Promise<ActionResult> {
  try {
    const user = await requireUser(['admin'], 'teachers');
    await connectDB();
    const teacher = await Teacher.findOneAndUpdate(
      { _id: id, schoolId: user.schoolId },
      { $set: { isDeleted: true, deletedAt: new Date(), status: 'inactive' } }
    );
    if (!teacher) throw new ActionError('Teacher not found', 404);
    if (teacher.userId) await User.updateOne({ _id: teacher.userId }, { $set: { isActive: false } });
    await writeAudit({ user, action: 'DELETE_TEACHER', entity: 'Teacher', entityId: id });
    revalidatePath('/', 'layout');
    return { ok: true, message: 'Teacher removed and login disabled' };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function resetTeacherPassword(teacherId: string): Promise<ActionResult> {
  try {
    const user = await requireUser(['admin'], 'teachers');
    await connectDB();
    const teacher = await Teacher.findOne({ _id: teacherId, schoolId: user.schoolId }).lean();
    if (!teacher?.userId) throw new ActionError('This teacher has no login account');
    const password = await resetAccountPassword(String(teacher.userId));
    await writeAudit({ user, action: 'RESET_TEACHER_PASSWORD', entity: 'Teacher', entityId: teacherId });
    return { ok: true, message: `New password for ${teacher.email}: ${password}`, data: { password } };
  } catch (error) {
    return handleActionError(error);
  }
}

/* ------------------------------------------------------------------ */
/* Staff                                                               */
/* ------------------------------------------------------------------ */
export async function createStaff(formData: FormData): Promise<ActionResult> {
  return crudCreate(Staff, formData, staffSchema, {
    roles: ['admin'],
    permission: 'teachers',
    entity: 'Staff member',
    transform: (data) => ({
      ...data,
      employeeId: data.employeeId || undefined,
      salary: {
        basic: data.salaryBasic,
        allowances: data.salaryAllowances,
        deductions: data.salaryDeductions,
      },
    }),
    beforeCreate: async (data, user) => {
      if (!user.schoolId) throw new ActionError('No school context');
      if (!data.employeeId) data.employeeId = await generateEmployeeId(user.schoolId);
      if (await Staff.exists({ schoolId: user.schoolId, employeeId: data.employeeId })) {
        throw new ActionError(`Employee id ${data.employeeId} already exists`);
      }
    },
  });
}

export async function updateStaff(formData: FormData): Promise<ActionResult> {
  return crudUpdate(Staff, formData, staffSchema, {
    roles: ['admin'],
    permission: 'teachers',
    entity: 'Staff member',
    transform: (data) => ({
      ...data,
      salary: {
        basic: data.salaryBasic,
        allowances: data.salaryAllowances,
        deductions: data.salaryDeductions,
      },
    }),
  });
}

export async function deleteStaff(id: string): Promise<ActionResult> {
  return crudDelete(Staff, id, { roles: ['admin'], permission: 'teachers', entity: 'Staff member' });
}

export async function getTeacherProfile(teacherId: string) {
  const user = await requireUser(['admin', 'teacher']);
  if (user.role === 'teacher' && user.teacherId !== teacherId) {
    throw new ActionError('You can only view your own profile', 403);
  }
  await connectDB();
  const teacher = await Teacher.findOne({ _id: teacherId, schoolId: user.schoolId, isDeleted: false }).lean();
  if (!teacher) throw new ActionError('Teacher not found', 404);
  return JSON.parse(JSON.stringify(teacher));
}
