'use server';

import { revalidatePath } from 'next/cache';
import { crudCreate, crudUpdate, crudDelete, handleActionError, requireUser, formToObject } from '@/lib/crud';
import { ActionError } from '@/lib/tenant';
import {
  academicYearSchema,
  classSchema,
  sectionSchema,
  subjectSchema,
  timetableSchema,
} from '@/lib/validations';
import { safeJson } from '@/lib/utils';
import { AcademicYear, Class, Section, Student, Subject, Timetable } from '@/models';
import { connectDB } from '@/lib/db';
import type { ActionResult } from '@/types';

const ROLES = ['admin'] as const;

export async function createAcademicYear(formData: FormData): Promise<ActionResult> {
  return crudCreate(AcademicYear, formData, academicYearSchema, {
    roles: [...ROLES],
    permission: 'academics',
    entity: 'Academic session',
    transform: (data) => ({ ...data, isCurrent: Boolean(data.isCurrent) }),
    beforeCreate: async (data, user) => {
      if (data.isCurrent && user.schoolId) {
        await AcademicYear.updateMany({ schoolId: user.schoolId }, { $set: { isCurrent: false } });
      }
    },
  });
}

export async function updateAcademicYear(formData: FormData): Promise<ActionResult> {
  return crudUpdate(AcademicYear, formData, academicYearSchema, {
    roles: [...ROLES],
    permission: 'academics',
    entity: 'Academic session',
    beforeUpdate: async (data, user, id) => {
      if (data.isCurrent && user.schoolId) {
        await AcademicYear.updateMany({ schoolId: user.schoolId, _id: { $ne: id } }, { $set: { isCurrent: false } });
      }
    },
  });
}

export async function deleteAcademicYear(id: string): Promise<ActionResult> {
  return crudDelete(AcademicYear, id, { roles: [...ROLES], permission: 'academics', entity: 'Academic session' });
}

export async function createClass(formData: FormData): Promise<ActionResult> {
  return crudCreate(Class, formData, classSchema, {
    roles: [...ROLES],
    permission: 'academics',
    entity: 'Class',
    transform: (data) => ({ ...data, academicYearId: data.academicYearId || null, classTeacherId: data.classTeacherId || null }),
  });
}

export async function updateClass(formData: FormData): Promise<ActionResult> {
  return crudUpdate(Class, formData, classSchema, {
    roles: [...ROLES],
    permission: 'academics',
    entity: 'Class',
    transform: (data) => ({ ...data, academicYearId: data.academicYearId || null, classTeacherId: data.classTeacherId || null }),
  });
}

export async function deleteClass(id: string): Promise<ActionResult> {
  try {
    const user = await requireUser(['admin'], 'academics');
    await connectDB();
    const students = await Student.countDocuments({ schoolId: user.schoolId, classId: id, isDeleted: false });
    if (students > 0) throw new ActionError(`This class has ${students} student(s). Move them before deleting.`);
    return crudDelete(Class, id, { roles: ['admin'], permission: 'academics', entity: 'Class' });
  } catch (error) {
    return handleActionError(error);
  }
}

export async function createSection(formData: FormData): Promise<ActionResult> {
  return crudCreate(Section, formData, sectionSchema, {
    roles: [...ROLES],
    permission: 'academics',
    entity: 'Section',
    transform: (data) => ({ ...data, classTeacherId: data.classTeacherId || null }),
  });
}

export async function updateSection(formData: FormData): Promise<ActionResult> {
  return crudUpdate(Section, formData, sectionSchema, {
    roles: [...ROLES],
    permission: 'academics',
    entity: 'Section',
    transform: (data) => ({ ...data, classTeacherId: data.classTeacherId || null }),
  });
}

export async function deleteSection(id: string): Promise<ActionResult> {
  return crudDelete(Section, id, { roles: [...ROLES], permission: 'academics', entity: 'Section' });
}

export async function createSubject(formData: FormData): Promise<ActionResult> {
  return crudCreate(Subject, formData, subjectSchema, {
    roles: [...ROLES],
    permission: 'academics',
    entity: 'Subject',
  });
}

export async function updateSubject(formData: FormData): Promise<ActionResult> {
  return crudUpdate(Subject, formData, subjectSchema, {
    roles: [...ROLES],
    permission: 'academics',
    entity: 'Subject',
  });
}

export async function deleteSubject(id: string): Promise<ActionResult> {
  return crudDelete(Subject, id, { roles: [...ROLES], permission: 'academics', entity: 'Subject' });
}

export async function saveTimetable(formData: FormData): Promise<ActionResult> {
  try {
    const user = await requireUser(['admin'], 'academics');
    const raw = formToObject(formData);
    const parsed = timetableSchema.safeParse({ ...raw, periods: safeJson(raw.periods, []) });
    if (!parsed.success) {
      return { ok: false, message: parsed.error.issues[0]?.message ?? 'Invalid timetable' };
    }
    await connectDB();
    const data = parsed.data;
    const periods = data.periods
      .filter((p) => p.subjectId)
      .map((p) => ({
        period: p.period,
        startTime: p.startTime,
        endTime: p.endTime,
        subjectId: p.subjectId,
        teacherId: p.teacherId || null,
        room: p.room ?? '',
      }));

    await Timetable.findOneAndUpdate(
      { schoolId: user.schoolId, sectionId: data.sectionId, day: data.day },
      {
        $set: {
          classId: data.classId,
          sectionId: data.sectionId,
          day: data.day,
          periods,
          isDeleted: false,
          deletedAt: null,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    revalidatePath('/', 'layout');
    return { ok: true, message: `Timetable saved for ${data.day}` };
  } catch (error) {
    return handleActionError(error);
  }
}
