'use server';

import { revalidatePath } from 'next/cache';
import { connectDB } from '@/lib/db';
import {
  crudCreate,
  crudUpdate,
  crudDelete,
  requireUser,
  handleActionError,
  formToObject,
  zodToResult,
} from '@/lib/crud';
import { ActionError } from '@/lib/tenant';
import { examSchema, examScheduleSchema, gradeScaleSchema, marksEntrySchema } from '@/lib/validations';
import { safeJson } from '@/lib/utils';
import { DEFAULT_GRADE_RANGES } from '@/lib/constants';
import { gradeFor, rankResults, type GradeRange } from '@/lib/grades';
import { Exam, ExamSchedule, Mark, GradeScale, Student, Subject, Teacher, Setting, School } from '@/models';
import type { ActionResult } from '@/types';

export async function createExam(formData: FormData): Promise<ActionResult> {
  return crudCreate(Exam, formData, examSchema, {
    roles: ['admin'],
    permission: 'exams',
    entity: 'Exam',
    transform: (data) => ({ ...data, academicYearId: data.academicYearId || null }),
  });
}

export async function updateExam(formData: FormData): Promise<ActionResult> {
  return crudUpdate(Exam, formData, examSchema, {
    roles: ['admin'],
    permission: 'exams',
    entity: 'Exam',
    transform: (data) => ({ ...data, academicYearId: data.academicYearId || null }),
  });
}

export async function deleteExam(id: string): Promise<ActionResult> {
  return crudDelete(Exam, id, { roles: ['admin'], permission: 'exams', entity: 'Exam' });
}

export async function createExamSchedule(formData: FormData): Promise<ActionResult> {
  return crudCreate(ExamSchedule, formData, examScheduleSchema, {
    roles: ['admin'],
    permission: 'exams',
    entity: 'Exam schedule',
  });
}

export async function updateExamSchedule(formData: FormData): Promise<ActionResult> {
  return crudUpdate(ExamSchedule, formData, examScheduleSchema, {
    roles: ['admin'],
    permission: 'exams',
    entity: 'Exam schedule',
  });
}

export async function deleteExamSchedule(id: string): Promise<ActionResult> {
  return crudDelete(ExamSchedule, id, { roles: ['admin'], permission: 'exams', entity: 'Exam schedule' });
}

export async function createGradeScale(formData: FormData): Promise<ActionResult> {
  return crudCreate(GradeScale, formData, gradeScaleSchema, {
    roles: ['admin'],
    permission: 'exams',
    entity: 'Grading scale',
    beforeCreate: async (data, user) => {
      if (data.isDefault && user.schoolId) {
        await GradeScale.updateMany({ schoolId: user.schoolId }, { $set: { isDefault: false } });
      }
    },
  });
}

export async function updateGradeScale(formData: FormData): Promise<ActionResult> {
  return crudUpdate(GradeScale, formData, gradeScaleSchema, {
    roles: ['admin'],
    permission: 'exams',
    entity: 'Grading scale',
    beforeUpdate: async (data, user, id) => {
      if (data.isDefault && user.schoolId) {
        await GradeScale.updateMany({ schoolId: user.schoolId, _id: { $ne: id } }, { $set: { isDefault: false } });
      }
    },
  });
}

export async function deleteGradeScale(id: string): Promise<ActionResult> {
  return crudDelete(GradeScale, id, { roles: ['admin'], permission: 'exams', entity: 'Grading scale' });
}

async function schoolRanges(schoolId: string): Promise<GradeRange[]> {
  const setting = await Setting.findOne({ schoolId }).lean();
  const scale = setting?.meta?.gradingScaleId
    ? await GradeScale.findOne({ _id: setting.meta.gradingScaleId, schoolId }).lean()
    : await GradeScale.findOne({ schoolId, isDefault: true, isDeleted: false }).lean();
  return scale?.ranges?.length ? (scale.ranges as GradeRange[]) : DEFAULT_GRADE_RANGES;
}

/* ------------------------------------------------------------------ */
/* Marks entry                                                         */
/* ------------------------------------------------------------------ */
export async function saveMarks(formData: FormData): Promise<ActionResult> {
  try {
    const user = await requireUser(['admin', 'teacher']);
    if (!user.schoolId) throw new ActionError('No school context');
    const raw = formToObject(formData);
    const parsed = marksEntrySchema.safeParse({ ...raw, entries: safeJson(raw.entries, []) });
    if (!parsed.success) return zodToResult(parsed.error);
    await connectDB();
    const data = parsed.data;

    if (user.role === 'teacher') {
      if (!user.teacherId) throw new ActionError('Teacher profile missing', 403);
      const teacher = await Teacher.findOne({ _id: user.teacherId, schoolId: user.schoolId }).lean();
      const allowed =
        (teacher?.subjects ?? []).some((s) => String(s) === data.subjectId) ||
        (teacher?.classes ?? []).some((c) => String(c) === data.classId);
      if (!allowed) throw new ActionError('You are not assigned to this class or subject', 403);
    }

    const ranges = await schoolRanges(user.schoolId);
    const students = await Student.find({
      schoolId: user.schoolId,
      classId: data.classId,
      isDeleted: false,
    })
      .select('_id sectionId')
      .lean();
    const studentMap = new Map(students.map((s) => [String(s._id), s]));

    const operations = data.entries
      .filter((entry) => studentMap.has(entry.studentId))
      .map((entry) => {
        const percent = entry.total > 0 ? (entry.obtained / entry.total) * 100 : 0;
        const grade = entry.isAbsent ? { grade: 'AB', point: 0 } : gradeFor(percent, ranges);
        const student = studentMap.get(entry.studentId);
        return {
          updateOne: {
            filter: {
              schoolId: user.schoolId,
              examId: data.examId,
              studentId: entry.studentId,
              subjectId: data.subjectId,
            },
            update: {
              $set: {
                classId: data.classId,
                sectionId: student?.sectionId ?? null,
                obtained: entry.isAbsent ? 0 : entry.obtained,
                total: entry.total,
                grade: grade.grade,
                gradePoint: grade.point,
                isAbsent: Boolean(entry.isAbsent),
                remarks: entry.remarks ?? '',
                enteredBy: user.id,
                isDeleted: false,
                deletedAt: null,
              },
            },
            upsert: true,
          },
        };
      });

    if (operations.length) {
      await Mark.bulkWrite(operations as never[], { ordered: false });
    }

    revalidatePath('/', 'layout');
    return { ok: true, message: `Marks saved for ${operations.length} student(s)` };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function publishExam(id: string): Promise<ActionResult> {
  try {
    const user = await requireUser(['admin'], 'exams');
    await connectDB();
    const exam = await Exam.findOneAndUpdate(
      { _id: id, schoolId: user.schoolId },
      { $set: { status: 'published' } },
      { new: true }
    );
    if (!exam) throw new ActionError('Exam not found', 404);
    revalidatePath('/', 'layout');
    return { ok: true, message: 'Results published to students' };
  } catch (error) {
    return handleActionError(error);
  }
}

/* ------------------------------------------------------------------ */
/* Read helpers                                                        */
/* ------------------------------------------------------------------ */
export async function getMarksSheet(examId: string, classId: string, sectionId: string, subjectId: string) {
  const user = await requireUser(['admin', 'teacher']);
  await connectDB();
  const filter: Record<string, unknown> = {
    schoolId: user.schoolId,
    classId,
    isDeleted: false,
    status: 'active',
  };
  if (sectionId) filter.sectionId = sectionId;

  const [students, marks, schedule, subject] = await Promise.all([
    Student.find(filter).sort({ rollNo: 1, firstName: 1 }).lean(),
    Mark.find({ schoolId: user.schoolId, examId, subjectId, isDeleted: false }).lean(),
    ExamSchedule.findOne({ schoolId: user.schoolId, examId, classId, subjectId }).lean(),
    Subject.findById(subjectId).lean(),
  ]);

  const markByStudent = new Map(marks.map((m) => [String(m.studentId), m]));
  return JSON.parse(
    JSON.stringify({
      totalMarks: schedule?.totalMarks ?? subject?.maxMarks ?? 100,
      passMarks: schedule?.passMarks ?? subject?.passMarks ?? 40,
      subjectName: subject?.name ?? '',
      students: students.map((s) => ({
        _id: String(s._id),
        name: `${s.firstName} ${s.lastName ?? ''}`.trim(),
        rollNo: s.rollNo,
        admissionNo: s.admissionNo,
        obtained: markByStudent.get(String(s._id))?.obtained ?? '',
        isAbsent: markByStudent.get(String(s._id))?.isAbsent ?? false,
        remarks: markByStudent.get(String(s._id))?.remarks ?? '',
      })),
    })
  );
}

export async function getExamResults(examId: string, classId: string, sectionId?: string) {
  const user = await requireUser(['admin', 'teacher', 'student', 'parent']);
  if (!user.schoolId) throw new ActionError('No school context');
  await connectDB();
  const studentFilter: Record<string, unknown> = { schoolId: user.schoolId, classId, isDeleted: false };
  if (sectionId) studentFilter.sectionId = sectionId;

  const [students, marks, subjects, ranges] = await Promise.all([
    Student.find(studentFilter).lean(),
    Mark.find({ schoolId: user.schoolId, examId, classId, isDeleted: false }).lean(),
    Subject.find({ schoolId: user.schoolId, isDeleted: false }).lean(),
    schoolRanges(user.schoolId),
  ]);
  const subjectMap = new Map(subjects.map((s) => [String(s._id), s.name]));
  const byStudent = new Map<string, { obtained: number; total: number; subjects: unknown[] }>();

  for (const mark of marks) {
    const key = String(mark.studentId);
    const current = byStudent.get(key) ?? { obtained: 0, total: 0, subjects: [] };
    current.obtained += mark.isAbsent ? 0 : mark.obtained;
    current.total += mark.total;
    current.subjects.push({
      subject: subjectMap.get(String(mark.subjectId)) ?? 'Subject',
      obtained: mark.obtained,
      total: mark.total,
      grade: mark.grade,
      isAbsent: mark.isAbsent,
    });
    byStudent.set(key, current);
  }

  const rows = students.map((student) => {
    const summary = byStudent.get(String(student._id)) ?? { obtained: 0, total: 0, subjects: [] };
    const percentage = summary.total > 0 ? Math.round((summary.obtained / summary.total) * 10000) / 100 : 0;
    const grade = gradeFor(percentage, ranges);
    return {
      studentId: String(student._id),
      name: `${student.firstName} ${student.lastName ?? ''}`.trim(),
      rollNo: student.rollNo,
      admissionNo: student.admissionNo,
      obtained: summary.obtained,
      total: summary.total,
      percentage,
      grade: grade.grade,
      gradePoint: grade.point,
      subjects: summary.subjects,
    };
  });

  return rankResults(rows);
}

export async function getReportCard(studentId: string, examId: string) {
  const user = await requireUser(['admin', 'teacher', 'student', 'parent']);
  if (!user.schoolId) throw new ActionError('No school context');
  await connectDB();

  const student = await Student.findOne({ _id: studentId, schoolId: user.schoolId, isDeleted: false }).lean();
  if (!student) throw new ActionError('Student not found', 404);
  if ((user.role === 'student' || user.role === 'parent') && String(student._id) !== String(user.studentId)) {
    throw new ActionError('You can only view your own report card', 403);
  }

  const [school, exam, marks, subjects, ranges, classmates] = await Promise.all([
    School.findById(user.schoolId).lean(),
    Exam.findOne({ _id: examId, schoolId: user.schoolId }).lean(),
    Mark.find({ schoolId: user.schoolId, examId, studentId, isDeleted: false }).lean(),
    Subject.find({ schoolId: user.schoolId, isDeleted: false }).lean(),
    schoolRanges(user.schoolId),
    Student.find({ schoolId: user.schoolId, classId: student.classId, isDeleted: false }).select('_id').lean(),
  ]);

  const subjectMap = new Map(subjects.map((s) => [String(s._id), s.name]));
  const subjectMarks = marks.map((m) => {
    const percent = m.total > 0 ? (m.obtained / m.total) * 100 : 0;
    const grade = gradeFor(percent, ranges);
    return {
      subject: subjectMap.get(String(m.subjectId)) ?? 'Subject',
      obtained: m.obtained,
      total: m.total,
      grade: m.isAbsent ? 'AB' : grade.grade,
      gradePoint: m.isAbsent ? 0 : grade.point,
      isAbsent: m.isAbsent,
    };
  });

  const obtained = subjectMarks.reduce((s, m) => s + m.obtained, 0);
  const total = subjectMarks.reduce((s, m) => s + m.total, 0);
  const percentage = total > 0 ? Math.round((obtained / total) * 10000) / 100 : 0;
  const grade = gradeFor(percentage, ranges);

  const allMarks = await Mark.find({
    schoolId: user.schoolId,
    examId,
    studentId: { $in: classmates.map((c) => c._id) },
    isDeleted: false,
  }).lean();
  const totals = new Map<string, { obtained: number; total: number }>();
  for (const m of allMarks) {
    const key = String(m.studentId);
    const current = totals.get(key) ?? { obtained: 0, total: 0 };
    current.obtained += m.isAbsent ? 0 : m.obtained;
    current.total += m.total;
    totals.set(key, current);
  }
  const ranked = [...totals.entries()]
    .map(([id, value]) => ({ id, percentage: value.total > 0 ? (value.obtained / value.total) * 100 : 0 }))
    .sort((a, b) => b.percentage - a.percentage);
  const rank = ranked.findIndex((r) => r.id === String(student._id)) + 1;

  return JSON.parse(
    JSON.stringify({
      school,
      exam,
      student,
      marks: subjectMarks,
      obtained,
      total,
      percentage,
      grade: grade.grade,
      gradePoint: grade.point,
      rank,
      outOf: ranked.length,
      ranges,
    })
  );
}
