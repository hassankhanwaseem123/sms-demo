import { requireRole } from '@/lib/session';
import { connectDB } from '@/lib/db';
import { Class, Section, Teacher } from '@/models';
import { PageHeader } from '@/components/ui/states';
import { AttendanceManager } from '@/components/admin/attendance-manager';

export const metadata = { title: 'Attendance' };

export default async function AttendancePage() {
  const user = await requireRole(['admin', 'accountant', 'receptionist']);
  await connectDB();
  if (!user.schoolId) return null;
  const schoolId = user.schoolId;

  const [classes, sections, teachers] = await Promise.all([
    Class.find({ schoolId, isDeleted: false }).sort({ numericOrder: 1, name: 1 }).lean(),
    Section.find({ schoolId, isDeleted: false }).sort({ name: 1 }).lean(),
    Teacher.find({ schoolId, isDeleted: false, status: 'active' }).sort({ firstName: 1 }).lean(),
  ]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Attendance"
        description="Mark daily student and teacher attendance. Records feed the dashboards, reports and attendance alerts."
      />
      <AttendanceManager
        classes={classes.map((c) => ({ value: String(c._id), label: c.name }))}
        sections={sections.map((s) => ({ value: String(s._id), label: s.name, classId: String(s.classId) }))}
        teachers={teachers.map((t) => ({ value: String(t._id), label: `${t.firstName} ${t.lastName ?? ''}`.trim() }))}
      />
    </div>
  );
}
