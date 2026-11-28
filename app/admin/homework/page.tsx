import { requireRole } from '@/lib/session';
import { connectDB } from '@/lib/db';
import { Class, Homework, Material, Section, Subject, Submission, Teacher } from '@/models';
import { PageHeader } from '@/components/ui/states';
import { HomeworkManager } from '@/components/admin/homework-manager';
import { plain } from '@/lib/serialize';

export const metadata = { title: 'Homework & material' };

export default async function HomeworkPage() {
  const user = await requireRole(['admin', 'accountant', 'receptionist']);
  await connectDB();
  if (!user.schoolId) return null;
  const schoolId = user.schoolId;

  const [homework, materials, classes, sections, subjects, teachers] = await Promise.all([
    Homework.find({ schoolId, isDeleted: false })
      .populate('classId', 'name')
      .populate('sectionId', 'name')
      .populate('subjectId', 'name')
      .populate('teacherId', 'firstName lastName')
      .sort({ createdAt: -1 })
      .lean(),
    Material.find({ schoolId, isDeleted: false })
      .populate('classId', 'name')
      .populate('sectionId', 'name')
      .populate('subjectId', 'name')
      .populate('teacherId', 'firstName lastName')
      .sort({ createdAt: -1 })
      .lean(),
    Class.find({ schoolId, isDeleted: false }).sort({ numericOrder: 1 }).lean(),
    Section.find({ schoolId, isDeleted: false }).lean(),
    Subject.find({ schoolId, isDeleted: false }).sort({ name: 1 }).lean(),
    Teacher.find({ schoolId, isDeleted: false, status: 'active' }).select('firstName lastName').lean(),
  ]);

  const counts = await Submission.aggregate([
    { $match: { schoolId, isDeleted: false } },
    { $group: { _id: '$homeworkId', count: { $sum: 1 } } },
  ]);
  const countMap = new Map(counts.map((r) => [String(r._id), r.count as number]));

  const teacherName = (value: unknown) => {
    const teacher = value as { firstName?: string; lastName?: string } | null;
    return `${teacher?.firstName ?? ''} ${teacher?.lastName ?? ''}`.trim();
  };

  const homeworkRows = homework.map((item) => ({
    _id: String(item._id),
    title: item.title,
    description: item.description ?? '',
    classId: String((item.classId as unknown as { _id?: string })?._id ?? item.classId),
    className: (item.classId as unknown as { name?: string })?.name ?? '',
    sectionId: item.sectionId ? String((item.sectionId as unknown as { _id?: string })?._id ?? item.sectionId) : '',
    sectionName: (item.sectionId as unknown as { name?: string })?.name ?? '',
    subjectId: String((item.subjectId as unknown as { _id?: string })?._id ?? item.subjectId),
    subjectName: (item.subjectId as unknown as { name?: string })?.name ?? '',
    teacherId: item.teacherId ? String((item.teacherId as unknown as { _id?: string })?._id ?? item.teacherId) : '',
    teacherName: teacherName(item.teacherId),
    dueDate: new Date(item.dueDate).toISOString(),
    maxMarks: item.maxMarks ?? 0,
    status: item.status,
    submissions: countMap.get(String(item._id)) ?? 0,
    attachmentUrl: item.attachments?.[0]?.url ?? '',
    attachmentName: item.attachments?.[0]?.name ?? '',
  }));

  const materialRows = materials.map((item) => ({
    _id: String(item._id),
    title: item.title,
    description: item.description ?? '',
    classId: String((item.classId as unknown as { _id?: string })?._id ?? item.classId),
    className: (item.classId as unknown as { name?: string })?.name ?? '',
    sectionId: item.sectionId ? String((item.sectionId as unknown as { _id?: string })?._id ?? item.sectionId) : '',
    sectionName: (item.sectionId as unknown as { name?: string })?.name ?? '',
    subjectId: String((item.subjectId as unknown as { _id?: string })?._id ?? item.subjectId),
    subjectName: (item.subjectId as unknown as { name?: string })?.name ?? '',
    teacherId: item.teacherId ? String((item.teacherId as unknown as { _id?: string })?._id ?? item.teacherId) : '',
    teacherName: teacherName(item.teacherId),
    type: item.type,
    url: item.url,
  }));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Homework & study material"
        description="Assign homework, share notes and track submissions across all classes."
      />
      <HomeworkManager
        homework={plain(homeworkRows)}
        materials={plain(materialRows)}
        classes={classes.map((c) => ({ value: String(c._id), label: c.name }))}
        sections={sections.map((s) => ({ value: String(s._id), label: s.name }))}
        subjects={subjects.map((s) => ({ value: String(s._id), label: s.name }))}
        teachers={teachers.map((t) => ({ value: String(t._id), label: `${t.firstName} ${t.lastName ?? ''}`.trim() }))}
      />
    </div>
  );
}
