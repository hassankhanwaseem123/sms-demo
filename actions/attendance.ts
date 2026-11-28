'use server';

import { revalidatePath } from 'next/cache';
import { connectDB } from '@/lib/db';
import { requireUser, handleActionError, formToObject } from '@/lib/crud';
import { ActionError } from '@/lib/tenant';
import { attendanceSchema, teacherAttendanceSchema } from '@/lib/validations';
import { safeJson } from '@/lib/utils';
import { Attendance, Class, Section, Student, Teacher, TeacherAttendance, Timetable } from '@/models';
import type { ActionResult } from '@/types';

function normalizeDate(value: Date) {
  const d = new Date(value);
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

export async function saveAttendance(formData: FormData): Promise<ActionResult> {
  try {
    const user = await requireUser(['admin', 'teacher']);
    const raw = formToObject(formData);
    const parsed = attendanceSchema.safeParse({ ...raw, records: safeJson(raw.records, []) });
    if (!parsed.success) {
      return { ok: false, message: parsed.error.issues[0]?.message ?? 'Invalid attendance data' };
    }
    await connectDB();
    const data = parsed.data;

    if (user.role === 'teacher') {
      if (!user.teacherId) throw new ActionError('Teacher profile missing', 403);
      const teacher = await Teacher.findOne({ _id: user.teacherId, schoolId: user.schoolId, isDeleted: false }).lean();
      if (!teacher) throw new ActionError('Teacher profile not found', 403);
      const assignedToClass = (teacher.classes ?? []).some((c) => String(c) === data.classId);
      const timetableEntry = await Timetable.exists({
        schoolId: user.schoolId,
        sectionId: data.sectionId,
        'periods.teacherId': user.teacherId,
      });
      if (!assignedToClass && !timetableEntry) {
        throw new ActionError('You can only mark attendance for your assigned classes', 403);
      }
    }

    const validStudents = await Student.find({
      schoolId: user.schoolId,
      sectionId: data.sectionId,
      isDeleted: false,
    })
      .select('_id')
      .lean();
    const validIds = new Set(validStudents.map((s) => String(s._id)));
    const records = data.records
      .filter((r) => validIds.has(r.studentId))
      .map((r) => ({ studentId: r.studentId, status: r.status, remarks: r.remarks ?? '' }));

    await Attendance.findOneAndUpdate(
      { schoolId: user.schoolId, date: normalizeDate(data.date), sectionId: data.sectionId },
      {
        $set: {
          classId: data.classId,
          sectionId: data.sectionId,
          date: normalizeDate(data.date),
          records,
          markedBy: user.id,
          isDeleted: false,
          deletedAt: null,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    revalidatePath('/', 'layout');
    return { ok: true, message: `Attendance saved for ${records.length} student(s)` };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function saveTeacherAttendance(formData: FormData): Promise<ActionResult> {
  try {
    const user = await requireUser(['admin'], 'attendance');
    const raw = formToObject(formData);
    const parsed = teacherAttendanceSchema.safeParse({ ...raw, records: safeJson(raw.records, []) });
    if (!parsed.success) {
      return { ok: false, message: parsed.error.issues[0]?.message ?? 'Invalid attendance data' };
    }
    await connectDB();
    const data = parsed.data;

    await TeacherAttendance.findOneAndUpdate(
      { schoolId: user.schoolId, date: normalizeDate(data.date) },
      {
        $set: {
          date: normalizeDate(data.date),
          records: data.records,
          markedBy: user.id,
          isDeleted: false,
          deletedAt: null,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    revalidatePath('/', 'layout');
    return { ok: true, message: `Teacher attendance saved for ${data.records.length} staff member(s)` };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function getAttendanceForDate(classId: string, sectionId: string, dateISO: string) {
  const user = await requireUser(['admin', 'teacher']);
  await connectDB();
  const date = normalizeDate(new Date(dateISO));
  const record = await Attendance.findOne({
    schoolId: user.schoolId,
    sectionId,
    date,
    isDeleted: false,
  }).lean();
  return record ? JSON.parse(JSON.stringify(record)) : null;
}

export async function deleteAttendance(id: string): Promise<ActionResult> {
  try {
    const user = await requireUser(['admin'], 'attendance');
    await connectDB();
    await Attendance.findOneAndUpdate(
      { _id: id, schoolId: user.schoolId },
      { $set: { isDeleted: true, deletedAt: new Date() } }
    );
    revalidatePath('/', 'layout');
    return { ok: true, message: 'Attendance record deleted' };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function getSectionsForClass(classId: string) {
  const user = await requireUser(['admin', 'teacher']);
  await connectDB();
  const sections = await Section.find({ schoolId: user.schoolId, classId, isDeleted: false }).sort({ name: 1 }).lean();
  return sections.map((s) => ({ _id: String(s._id), name: s.name }));
}

export async function getClassRoster(classId: string, sectionId: string) {
  const user = await requireUser(['admin', 'teacher']);
  await connectDB();
  const [cls, section, students] = await Promise.all([
    Class.findOne({ _id: classId, schoolId: user.schoolId }).lean(),
    Section.findOne({ _id: sectionId, schoolId: user.schoolId }).lean(),
    Student.find({ schoolId: user.schoolId, classId, sectionId, isDeleted: false, status: 'active' })
      .sort({ rollNo: 1, firstName: 1 })
      .lean(),
  ]);
  return JSON.parse(
    JSON.stringify({
      className: cls?.name ?? '',
      sectionName: section?.name ?? '',
      students: students.map((s) => ({
        _id: String(s._id),
        name: `${s.firstName} ${s.lastName ?? ''}`.trim(),
        rollNo: s.rollNo,
        admissionNo: s.admissionNo,
      })),
    })
  );
}
