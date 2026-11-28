import { requireRole } from '@/lib/session';
import { connectDB } from '@/lib/db';
import { Class, Staff, Subject, Teacher } from '@/models';
import { PageHeader } from '@/components/ui/states';
import { PeopleManager } from '@/components/admin/people-manager';
import { plain } from '@/lib/serialize';

export const metadata = { title: 'Teachers & staff' };

export default async function TeachersPage() {
  const user = await requireRole(['admin', 'accountant', 'receptionist']);
  await connectDB();
  if (!user.schoolId) return null;
  const schoolId = user.schoolId;

  const [teachers, staff, subjects, classes] = await Promise.all([
    Teacher.find({ schoolId, isDeleted: false }).sort({ createdAt: -1 }).lean(),
    Staff.find({ schoolId, isDeleted: false }).sort({ createdAt: -1 }).lean(),
    Subject.find({ schoolId, isDeleted: false }).select('name').sort({ name: 1 }).lean(),
    Class.find({ schoolId, isDeleted: false }).select('name').sort({ numericOrder: 1 }).lean(),
  ]);

  const classNames = new Map(classes.map((c) => [String(c._id), c.name]));
  const subjectNames = new Map(subjects.map((s) => [String(s._id), s.name]));

  const teacherRows = teachers.map((teacher) => ({
    _id: String(teacher._id),
    firstName: teacher.firstName,
    lastName: teacher.lastName ?? '',
    fullName: `${teacher.firstName} ${teacher.lastName ?? ''}`.trim(),
    employeeId: teacher.employeeId,
    gender: teacher.gender,
    dob: teacher.dob ? new Date(teacher.dob).toISOString() : '',
    phone: teacher.phone ?? '',
    email: teacher.email ?? '',
    cnic: teacher.cnic ?? '',
    address: teacher.address ?? '',
    qualification: teacher.qualification ?? '',
    specialization: teacher.specialization ?? '',
    experienceYears: teacher.experienceYears ?? 0,
    joiningDate: teacher.joiningDate ? new Date(teacher.joiningDate).toISOString() : '',
    designation: teacher.designation ?? 'Teacher',
    department: teacher.department ?? 'Academics',
    subjects: (teacher.subjects ?? []).map((id) => String(id)),
    classes: (teacher.classes ?? []).map((id) => String(id)),
    classesLabel: (teacher.classes ?? []).map((id) => classNames.get(String(id)) ?? '').filter(Boolean),
    subjectsLabel: (teacher.subjects ?? []).map((id) => subjectNames.get(String(id)) ?? '').filter(Boolean),
    salaryBasic: teacher.salary?.basic ?? 0,
    salaryHouseRent: teacher.salary?.houseRent ?? 0,
    salaryAllowances: teacher.salary?.allowances ?? 0,
    salaryDeductions: teacher.salary?.deductions ?? 0,
    status: teacher.status,
    notes: teacher.notes ?? '',
  }));

  const staffRows = staff.map((member) => ({
    _id: String(member._id),
    firstName: member.firstName,
    lastName: member.lastName ?? '',
    fullName: `${member.firstName} ${member.lastName ?? ''}`.trim(),
    employeeId: member.employeeId,
    phone: member.phone ?? '',
    email: member.email ?? '',
    designation: member.designation ?? 'Staff',
    department: member.department ?? 'Administration',
    qualification: member.qualification ?? '',
    joiningDate: member.joiningDate ? new Date(member.joiningDate).toISOString() : '',
    salaryBasic: member.salary?.basic ?? 0,
    salaryAllowances: member.salary?.allowances ?? 0,
    salaryDeductions: member.salary?.deductions ?? 0,
    status: member.status,
  }));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Teachers & staff"
        description="Manage teaching and non-teaching employees, their assignments and salary structure. Teacher logins are created automatically."
      />
      <PeopleManager
        teachers={plain(teacherRows)}
        staff={plain(staffRows)}
        subjects={subjects.map((s) => ({ value: String(s._id), label: s.name }))}
        classes={classes.map((c) => ({ value: String(c._id), label: c.name }))}
      />
    </div>
  );
}
