import { requireRole } from '@/lib/session';
import { connectDB } from '@/lib/db';
import { AcademicYear, Class, Section, Student, Subject, Teacher, Timetable } from '@/models';
import { PageHeader } from '@/components/ui/states';
import { AcademicsManager } from '@/components/admin/academics-manager';
import { plain } from '@/lib/serialize';

export const metadata = { title: 'Academics' };

export default async function AcademicsPage() {
  const user = await requireRole(['admin', 'accountant', 'receptionist']);
  await connectDB();
  if (!user.schoolId) return null;
  const schoolId = user.schoolId;

  const [years, classes, sections, subjects, teachers, timetables, studentCounts] = await Promise.all([
    AcademicYear.find({ schoolId, isDeleted: false }).sort({ startDate: -1 }).lean(),
    Class.find({ schoolId, isDeleted: false }).populate('classTeacherId', 'firstName lastName').sort({ numericOrder: 1 }).lean(),
    Section.find({ schoolId, isDeleted: false }).populate('classId', 'name').sort({ name: 1 }).lean(),
    Subject.find({ schoolId, isDeleted: false }).populate('classIds', 'name').sort({ name: 1 }).lean(),
    Teacher.find({ schoolId, isDeleted: false, status: 'active' }).select('firstName lastName').sort({ firstName: 1 }).lean(),
    Timetable.find({ schoolId, isDeleted: false }).lean(),
    Student.aggregate([
      { $match: { schoolId, isDeleted: false, status: 'active' } },
      { $group: { _id: '$classId', count: { $sum: 1 } } },
    ]),
  ]);

  const countMap = new Map(studentCounts.map((r) => [String(r._id), r.count as number]));

  const teacherOptions = teachers.map((t) => ({
    value: String(t._id),
    label: `${t.firstName} ${t.lastName ?? ''}`.trim(),
  }));

  const classRows = classes.map((cls) => ({
    _id: String(cls._id),
    name: cls.name,
    numericOrder: cls.numericOrder ?? 0,
    academicYearId: cls.academicYearId ? String(cls.academicYearId) : '',
    classTeacherId: cls.classTeacherId ? String((cls.classTeacherId as unknown as { _id?: string })?._id ?? cls.classTeacherId) : '',
    classTeacherName:
      `${(cls.classTeacherId as unknown as { firstName?: string; lastName?: string })?.firstName ?? ''} ${
        (cls.classTeacherId as unknown as { lastName?: string })?.lastName ?? ''
      }`.trim() || '—',
    description: cls.description ?? '',
    studentCount: countMap.get(String(cls._id)) ?? 0,
  }));

  const sectionRows = sections.map((section) => ({
    _id: String(section._id),
    classId: String((section.classId as unknown as { _id?: string })?._id ?? section.classId),
    className: (section.classId as unknown as { name?: string })?.name ?? '',
    name: section.name,
    capacity: section.capacity ?? 0,
    classTeacherId: section.classTeacherId ? String(section.classTeacherId) : '',
    room: section.room ?? '',
  }));

  const subjectRows = subjects.map((subject) => ({
    _id: String(subject._id),
    name: subject.name,
    code: subject.code ?? '',
    classIds: (subject.classIds ?? []).map((c) => String((c as unknown as { _id?: string })?._id ?? c)),
    classLabels: (subject.classIds ?? [])
      .map((c) => (c as unknown as { name?: string })?.name ?? '')
      .filter(Boolean),
    teacherIds: (subject.teacherIds ?? []).map((t) => String(t)),
    isElective: Boolean(subject.isElective),
    maxMarks: subject.maxMarks ?? 100,
    passMarks: subject.passMarks ?? 40,
  }));

  const yearRows = years.map((year) => ({
    _id: String(year._id),
    name: year.name,
    startDate: new Date(year.startDate).toISOString(),
    endDate: new Date(year.endDate).toISOString(),
    isCurrent: Boolean(year.isCurrent),
  }));

  const timetableRows = timetables.map((table) => ({
    sectionId: String(table.sectionId),
    day: table.day,
    periods: (table.periods ?? []).map((p) => ({
      period: p.period,
      startTime: p.startTime,
      endTime: p.endTime,
      subjectId: p.subjectId ? String(p.subjectId) : '',
      teacherId: p.teacherId ? String(p.teacherId) : '',
      room: p.room ?? '',
    })),
  }));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Academic structure"
        description="Sessions, classes, sections, subjects and weekly timetables. This structure drives attendance, exams and fees."
      />
      <AcademicsManager
        years={plain(yearRows)}
        classes={plain(classRows)}
        sections={plain(sectionRows)}
        subjects={plain(subjectRows)}
        teachers={teacherOptions}
        timetables={plain(timetableRows)}
      />
    </div>
  );
}
