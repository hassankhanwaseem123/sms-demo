import { requireRole } from '@/lib/session';
import { connectDB } from '@/lib/db';
import { AcademicYear, Class, Exam, ExamSchedule, GradeScale, School, Section, Subject, Teacher } from '@/models';
import { PageHeader } from '@/components/ui/states';
import { ExamsManager, type ExamRow } from '@/components/admin/exams-manager';
import { plain } from '@/lib/serialize';
import { DEFAULT_GRADE_RANGES } from '@/lib/constants';

export const metadata = { title: 'Exams & results' };

export default async function ExamsPage() {
  const user = await requireRole(['admin', 'accountant', 'receptionist']);
  await connectDB();
  if (!user.schoolId) return null;
  const schoolId = user.schoolId;

  const [exams, schedules, grades, classes, sections, subjects, years, teachers, school] = await Promise.all([
    Exam.find({ schoolId, isDeleted: false }).populate('classIds', 'name').sort({ startDate: -1 }).lean(),
    ExamSchedule.find({ schoolId, isDeleted: false })
      .populate('examId', 'name')
      .populate('classId', 'name')
      .populate('subjectId', 'name')
      .sort({ date: 1 })
      .lean(),
    GradeScale.find({ schoolId, isDeleted: false }).sort({ name: 1 }).lean(),
    Class.find({ schoolId, isDeleted: false }).sort({ numericOrder: 1 }).lean(),
    Section.find({ schoolId, isDeleted: false }).lean(),
    Subject.find({ schoolId, isDeleted: false }).sort({ name: 1 }).lean(),
    AcademicYear.find({ schoolId, isDeleted: false }).sort({ startDate: -1 }).lean(),
    Teacher.find({ schoolId, isDeleted: false, status: 'active' }).select('firstName lastName').lean(),
    School.findById(schoolId).lean(),
  ]);

  const examRows: ExamRow[] = exams.map((exam) => ({
    _id: String(exam._id),
    name: exam.name,
    type: exam.type,
    startDate: new Date(exam.startDate).toISOString(),
    endDate: new Date(exam.endDate).toISOString(),
    status: exam.status,
    classLabels: (exam.classIds ?? []).map((c) => (c as unknown as { name?: string })?.name ?? '').filter(Boolean),
    description: exam.description ?? '',
  }));

  const examNames = new Map(exams.map((e) => [String(e._id), e.name]));
  const classNames = new Map(classes.map((c) => [String(c._id), c.name]));
  const subjectNames = new Map(subjects.map((s) => [String(s._id), s.name]));

  const scheduleRows = schedules.map((schedule) => ({
    _id: String(schedule._id),
    examId: String((schedule.examId as unknown as { _id?: string })?._id ?? schedule.examId),
    examName: (schedule.examId as unknown as { name?: string })?.name ?? examNames.get(String(schedule.examId)) ?? '',
    classId: String((schedule.classId as unknown as { _id?: string })?._id ?? schedule.classId),
    className: (schedule.classId as unknown as { name?: string })?.name ?? classNames.get(String(schedule.classId)) ?? '',
    subjectId: String((schedule.subjectId as unknown as { _id?: string })?._id ?? schedule.subjectId),
    subjectName: (schedule.subjectId as unknown as { name?: string })?.name ?? subjectNames.get(String(schedule.subjectId)) ?? '',
    date: new Date(schedule.date).toISOString(),
    startTime: schedule.startTime,
    endTime: schedule.endTime,
    totalMarks: schedule.totalMarks,
    passMarks: schedule.passMarks,
    room: schedule.room ?? '',
  }));

  const gradeRows = grades.map((grade) => ({
    _id: String(grade._id),
    name: grade.name,
    isDefault: Boolean(grade.isDefault),
    ranges: grade.ranges ?? DEFAULT_GRADE_RANGES,
    rangesLabel: (grade.ranges ?? []).map((r) => `${r.grade} ${r.min}-${r.max}`),
  }));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Exams & results"
        description="Create exams, schedule papers, enter marks and publish ranked report cards."
      />
      <ExamsManager
        exams={plain(examRows)}
        schedules={plain(scheduleRows)}
        grades={plain(gradeRows)}
        classes={classes.map((c) => ({ value: String(c._id), label: c.name }))}
        sections={sections.map((s) => ({ value: String(s._id), label: s.name, classId: String(s.classId) }))}
        subjects={subjects.map((s) => ({ value: String(s._id), label: s.name }))}
        years={years.map((y) => ({ value: String(y._id), label: y.name }))}
        teachers={teachers.map((t) => ({ value: String(t._id), label: `${t.firstName} ${t.lastName ?? ''}`.trim() }))}
        school={plain(school ?? {})}
      />
    </div>
  );
}
