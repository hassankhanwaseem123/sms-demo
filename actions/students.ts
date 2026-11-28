'use server';

import { revalidatePath } from 'next/cache';
import { connectDB } from '@/lib/db';
import { requireUser, handleActionError, formToObject, zodToResult } from '@/lib/crud';
import { ActionError } from '@/lib/tenant';
import { studentSchema } from '@/lib/validations';
import { createLoginAccount, studentEmail, resetAccountPassword } from '@/lib/accounts';
import { nextSequence } from '@/models/core';
import { writeAudit } from '@/lib/audit';
import { School, Student, User, Class, Section, FeeVoucher } from '@/models';
import type { ActionResult } from '@/types';

async function resolveEmailAndSlug(schoolId: string) {
  const school = await School.findById(schoolId).lean();
  return { school, slug: school?.slug ?? 'school' };
}

async function generateAdmissionNo(schoolId: string) {
  const year = new Date().getFullYear();
  const seq = await nextSequence(schoolId, `admission-${year}`, 1);
  return `ADM-${year}-${String(seq).padStart(4, '0')}`;
}

async function nextRollNo(schoolId: string, classId: string, sectionId?: string | null) {
  const count = await Student.countDocuments({
    schoolId,
    classId,
    ...(sectionId ? { sectionId } : {}),
    isDeleted: false,
  });
  return String(count + 1).padStart(2, '0');
}

function studentPayload(data: Record<string, any>) {
  return {
    rollNo: data.rollNo,
    firstName: data.firstName,
    lastName: data.lastName,
    gender: data.gender,
    dob: data.dob ?? null,
    bloodGroup: data.bloodGroup,
    photo: data.photo || null,
    classId: data.classId,
    sectionId: data.sectionId || null,
    academicYearId: data.academicYearId || null,
    guardian: {
      name: data.guardianName,
      relation: data.guardianRelation || 'Father',
      phone: data.guardianPhone,
      email: data.guardianEmail,
      occupation: data.guardianOccupation,
      cnic: data.guardianCnic,
    },
    address: data.address,
    city: data.city,
    phone: data.phone,
    email: data.email,
    previousSchool: data.previousSchool,
    previousClass: data.previousClass,
    admissionDate: data.admissionDate ?? new Date(),
    status: data.status,
    discountPercent: data.discountPercent,
    siblingIds: data.siblingIds,
    transportRouteId: data.transportRouteId || null,
    hostelRoomId: data.hostelRoomId || null,
    emergencyContact: data.emergencyContact,
    notes: data.notes,
  };
}

export async function createStudent(formData: FormData): Promise<ActionResult> {
  try {
    const user = await requireUser(['admin', 'receptionist'], 'students');
    if (!user.schoolId) throw new ActionError('No school context');
    const parsed = studentSchema.safeParse(formToObject(formData));
    if (!parsed.success) return zodToResult(parsed.error);
    await connectDB();

    const data = parsed.data;
    const { slug } = await resolveEmailAndSlug(user.schoolId);
    const admissionNo = data.admissionNo?.trim() || (await generateAdmissionNo(user.schoolId));
    const email = data.email || studentEmail(admissionNo, slug);

    if (await User.exists({ email })) throw new ActionError(`A login account already exists for ${email}`);
    if (await Student.exists({ schoolId: user.schoolId, admissionNo })) {
      throw new ActionError(`Admission number ${admissionNo} is already in use`);
    }

    const student = await Student.create({
      schoolId: user.schoolId,
      admissionNo,
      ...studentPayload(data),
      rollNo: data.rollNo || (await nextRollNo(user.schoolId, data.classId, data.sectionId)),
    });

    const account = await createLoginAccount({
      name: `${data.firstName} ${data.lastName}`.trim(),
      email,
      role: 'student',
      schoolId: user.schoolId,
      studentId: String(student._id),
      createdBy: user.id,
    });

    await Student.updateOne({ _id: student._id }, { $set: { userId: account.user._id, email } });
    await writeAudit({
      user,
      action: 'CREATE_STUDENT',
      entity: 'Student',
      entityId: String(student._id),
      meta: { admissionNo, email },
    });

    revalidatePath('/', 'layout');
    return {
      ok: true,
      message: `Student added. Login: ${email} / ${account.password}`,
      data: { admissionNo, email, password: account.password, studentId: String(student._id) },
    };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function updateStudent(formData: FormData): Promise<ActionResult> {
  try {
    const user = await requireUser(['admin', 'receptionist'], 'students');
    if (!user.schoolId) throw new ActionError('No school context');
    const raw = formToObject(formData);
    const id = raw.id;
    delete raw.id;
    if (!id) throw new ActionError('Student id missing');
    const parsed = studentSchema.safeParse(raw);
    if (!parsed.success) return zodToResult(parsed.error);
    await connectDB();

    const data = parsed.data;
    const existing = await Student.findOne({ _id: id, schoolId: user.schoolId, isDeleted: false });
    if (!existing) throw new ActionError('Student not found', 404);

    const update: Record<string, unknown> = { ...studentPayload(data) };
    if (data.admissionNo) update.admissionNo = data.admissionNo;
    if (!data.rollNo) update.rollNo = existing.rollNo;

    if (data.email && data.email !== existing.email) {
      const duplicate = await User.exists({ email: data.email, _id: { $ne: existing.userId } });
      if (duplicate) throw new ActionError('This email is already used by another account');
      update.email = data.email;
      if (existing.userId) await User.updateOne({ _id: existing.userId }, { $set: { email: data.email } });
    }

    await Student.updateOne({ _id: id }, { $set: update }, { runValidators: true });
    if (existing.userId) {
      await User.updateOne(
        { _id: existing.userId },
        { $set: { name: `${data.firstName} ${data.lastName}`.trim() } }
      );
    }

    await writeAudit({ user, action: 'UPDATE_STUDENT', entity: 'Student', entityId: id });
    revalidatePath('/', 'layout');
    return { ok: true, message: 'Student updated successfully' };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function deleteStudent(id: string): Promise<ActionResult> {
  try {
    const user = await requireUser(['admin'], 'students');
    await connectDB();
    const student = await Student.findOneAndUpdate(
      { _id: id, schoolId: user.schoolId },
      { $set: { isDeleted: true, deletedAt: new Date(), status: 'left' } }
    );
    if (!student) throw new ActionError('Student not found', 404);
    if (student.userId) await User.updateOne({ _id: student.userId }, { $set: { isActive: false } });
    await writeAudit({ user, action: 'DELETE_STUDENT', entity: 'Student', entityId: id });
    revalidatePath('/', 'layout');
    return { ok: true, message: 'Student removed and login disabled' };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function setStudentStatus(
  id: string,
  status: 'active' | 'left' | 'graduated' | 'transferred' | 'suspended'
): Promise<ActionResult> {
  try {
    const user = await requireUser(['admin'], 'students');
    await connectDB();
    const student = await Student.findOneAndUpdate(
      { _id: id, schoolId: user.schoolId },
      { $set: { status } },
      { new: true }
    );
    if (!student) throw new ActionError('Student not found', 404);
    if (student.userId) {
      await User.updateOne({ _id: student.userId }, { $set: { isActive: status === 'active' } });
    }
    await writeAudit({ user, action: 'STUDENT_STATUS', entity: 'Student', entityId: id, meta: { status } });
    revalidatePath('/', 'layout');
    return { ok: true, message: `Student marked ${status}` };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function promoteStudents(formData: FormData): Promise<ActionResult> {
  try {
    const user = await requireUser(['admin'], 'students');
    if (!user.schoolId) throw new ActionError('No school context');
    const raw = formToObject(formData);
    const fromClassId = raw.fromClassId;
    const toClassId = raw.toClassId;
    if (!fromClassId || !toClassId) throw new ActionError('Select both source and target classes');
    if (fromClassId === toClassId) throw new ActionError('Source and target classes must be different');
    await connectDB();

    const filter: Record<string, unknown> = {
      schoolId: user.schoolId,
      classId: fromClassId,
      isDeleted: false,
      status: 'active',
    };
    if (raw.sectionId) filter.sectionId = raw.sectionId;

    const result = await Student.updateMany(filter, {
      $set: { classId: toClassId, sectionId: null, rollNo: '' },
    });

    await writeAudit({
      user,
      action: 'PROMOTE_STUDENTS',
      entity: 'Student',
      meta: { fromClassId, toClassId, count: result.modifiedCount },
    });
    revalidatePath('/', 'layout');
    return { ok: true, message: `${result.modifiedCount} student(s) promoted successfully` };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function importStudents(formData: FormData): Promise<ActionResult> {
  try {
    const user = await requireUser(['admin'], 'students');
    if (!user.schoolId) throw new ActionError('No school context');
    const raw = formToObject(formData);
    const classId = raw.classId;
    const sectionId = raw.sectionId || null;
    if (!classId) throw new ActionError('Select a class for the import');
    let rows: Record<string, string>[] = [];
    try {
      rows = JSON.parse(raw.rows || '[]');
    } catch {
      throw new ActionError('Invalid import data');
    }
    if (!Array.isArray(rows) || rows.length === 0) throw new ActionError('No rows to import');
    if (rows.length > 500) throw new ActionError('Import at most 500 rows at a time');

    await connectDB();
    const { slug } = await resolveEmailAndSlug(user.schoolId);
    let created = 0;
    const errors: string[] = [];

    for (const [index, row] of rows.entries()) {
      try {
        if (!row.firstName) throw new Error('First name missing');
        const admissionNo = await generateAdmissionNo(user.schoolId);
        const email = row.email || studentEmail(admissionNo, slug);
        if (await User.exists({ email })) throw new Error('Email already exists');
        const student = await Student.create({
          schoolId: user.schoolId,
          admissionNo,
          rollNo: await nextRollNo(user.schoolId, classId, sectionId),
          firstName: row.firstName,
          lastName: row.lastName || '',
          gender: ['male', 'female', 'other'].includes(row.gender) ? row.gender : 'male',
          classId,
          sectionId,
          dob: row.dob ? new Date(row.dob) : null,
          email,
          guardian: { name: row.guardianName || '', phone: row.guardianPhone || '', relation: 'Father' },
          admissionDate: new Date(),
          status: 'active',
        });
        await createLoginAccount({
          name: `${row.firstName} ${row.lastName || ''}`.trim(),
          email,
          role: 'student',
          schoolId: user.schoolId,
          studentId: String(student._id),
          createdBy: user.id,
        }).then((account) =>
          Student.updateOne({ _id: student._id }, { $set: { userId: account.user._id } })
        );
        created += 1;
      } catch (error) {
        errors.push(`Row ${index + 2}: ${error instanceof Error ? error.message : 'failed'}`);
      }
    }

    await writeAudit({
      user,
      action: 'IMPORT_STUDENTS',
      entity: 'Student',
      meta: { created, failed: errors.length },
    });
    revalidatePath('/', 'layout');
    return {
      ok: true,
      message: `${created} student(s) imported${errors.length ? ` · ${errors.length} failed` : ''}`,
      data: { created, errors: errors.slice(0, 10) },
    };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function addStudentDocument(formData: FormData): Promise<ActionResult> {
  try {
    const user = await requireUser(['admin', 'receptionist'], 'students');
    const raw = formToObject(formData);
    if (!raw.studentId || !raw.url) throw new ActionError('Document URL is required');
    await connectDB();
    const student = await Student.findOneAndUpdate(
      { _id: raw.studentId, schoolId: user.schoolId },
      { $push: { documents: { name: raw.name || 'Document', url: raw.url, uploadedAt: new Date() } } },
      { new: true }
    );
    if (!student) throw new ActionError('Student not found', 404);
    revalidatePath('/', 'layout');
    return { ok: true, message: 'Document attached' };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function removeStudentDocument(studentId: string, url: string): Promise<ActionResult> {
  try {
    const user = await requireUser(['admin'], 'students');
    await connectDB();
    await Student.updateOne(
      { _id: studentId, schoolId: user.schoolId },
      { $pull: { documents: { url } } }
    );
    revalidatePath('/', 'layout');
    return { ok: true, message: 'Document removed' };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function resetStudentPassword(studentId: string): Promise<ActionResult> {
  try {
    const user = await requireUser(['admin'], 'students');
    await connectDB();
    const student = await Student.findOne({ _id: studentId, schoolId: user.schoolId }).lean();
    if (!student?.userId) throw new ActionError('This student has no login account');
    const password = await resetAccountPassword(String(student.userId));
    await writeAudit({ user, action: 'RESET_STUDENT_PASSWORD', entity: 'Student', entityId: studentId });
    return {
      ok: true,
      message: `New password for ${student.email}: ${password}`,
      data: { password, email: student.email },
    };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function getStudentProfile(studentId: string) {
  const user = await requireUser(['admin', 'receptionist', 'accountant', 'teacher']);
  await connectDB();
  const student = await Student.findOne({ _id: studentId, schoolId: user.schoolId, isDeleted: false }).lean();
  if (!student) throw new ActionError('Student not found', 404);
  const [cls, section, vouchers] = await Promise.all([
    Class.findById(student.classId).lean(),
    student.sectionId ? Section.findById(student.sectionId).lean() : null,
    FeeVoucher.find({ schoolId: user.schoolId, studentId, isDeleted: false }).sort({ dueDate: -1 }).limit(12).lean(),
  ]);
  return JSON.parse(
    JSON.stringify({
      student,
      className: cls?.name ?? '',
      sectionName: section?.name ?? '',
      vouchers,
    })
  );
}
