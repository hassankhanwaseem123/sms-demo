import { requireRole } from '@/lib/session';
import { connectDB } from '@/lib/db';
import { Class, Section, Student, AcademicYear, Route, HostelRoom } from '@/models';
import { PageHeader } from '@/components/ui/states';
import { CrudManager, type CrudColumn, type CrudField } from '@/components/crud-manager';
import { StudentTools } from '@/components/admin/student-tools';
import { createStudent, updateStudent, deleteStudent } from '@/actions/students';
import { plain } from '@/lib/serialize';

export const metadata = { title: 'Students' };

export default async function StudentsPage() {
  const user = await requireRole(['admin', 'receptionist', 'accountant']);
  await connectDB();
  if (!user.schoolId) return null;
  const schoolId = user.schoolId;

  const [students, classes, sections, years, routes, rooms] = await Promise.all([
    Student.find({ schoolId, isDeleted: false })
      .populate('classId', 'name')
      .populate('sectionId', 'name')
      .sort({ createdAt: -1 })
      .limit(2000)
      .lean(),
    Class.find({ schoolId, isDeleted: false }).sort({ numericOrder: 1, name: 1 }).lean(),
    Section.find({ schoolId, isDeleted: false }).sort({ name: 1 }).lean(),
    AcademicYear.find({ schoolId, isDeleted: false }).sort({ startDate: -1 }).lean(),
    Route.find({ schoolId, isDeleted: false }).select('name').lean(),
    HostelRoom.find({ schoolId, isDeleted: false }).select('roomNo').lean(),
  ]);

  const classOptions = classes.map((c) => ({ value: String(c._id), label: c.name }));
  const sectionOptions = sections.map((s) => ({ value: String(s._id), label: s.name }));

  const rows = students.map((student) => ({
    _id: String(student._id),
    admissionNo: student.admissionNo,
    rollNo: student.rollNo,
    firstName: student.firstName,
    lastName: student.lastName ?? '',
    fullName: `${student.firstName} ${student.lastName ?? ''}`.trim(),
    gender: student.gender,
    dob: student.dob ? new Date(student.dob).toISOString() : '',
    bloodGroup: student.bloodGroup ?? '',
    photo: student.photo ?? '',
    classId: String(student.classId?._id ?? student.classId ?? ''),
    className: (student.classId as unknown as { name?: string })?.name ?? '',
    sectionId: student.sectionId ? String((student.sectionId as unknown as { _id?: string })?._id ?? student.sectionId) : '',
    sectionName: (student.sectionId as unknown as { name?: string })?.name ?? '',
    academicYearId: student.academicYearId ? String(student.academicYearId) : '',
    guardianName: student.guardian?.name ?? '',
    guardianRelation: student.guardian?.relation ?? 'Father',
    guardianPhone: student.guardian?.phone ?? '',
    guardianEmail: student.guardian?.email ?? '',
    guardianOccupation: student.guardian?.occupation ?? '',
    guardianCnic: student.guardian?.cnic ?? '',
    address: student.address ?? '',
    city: student.city ?? '',
    phone: student.phone ?? '',
    email: student.email ?? '',
    admissionDate: student.admissionDate ? new Date(student.admissionDate).toISOString() : '',
    status: student.status,
    discountPercent: student.discountPercent ?? 0,
    transportRouteId: student.transportRouteId ? String(student.transportRouteId) : '',
    hostelRoomId: student.hostelRoomId ? String(student.hostelRoomId) : '',
    emergencyContact: student.emergencyContact ?? '',
    notes: student.notes ?? '',
  }));

  const columns: CrudColumn[] = [
    { key: 'fullName', header: 'Student', subKey: 'admissionNo', type: 'link' },
    { key: 'className', header: 'Class', subKey: 'sectionName' },
    { key: 'rollNo', header: 'Roll' },
    { key: 'guardianName', header: 'Guardian', subKey: 'guardianPhone' },
    { key: 'phone', header: 'Phone' },
    { key: 'status', header: 'Status', type: 'badge' },
  ];

  const fields: CrudField[] = [
    { name: 'firstName', label: 'First name', required: true, placeholder: 'Ali' },
    { name: 'lastName', label: 'Last name', placeholder: 'Khan' },
    {
      name: 'gender',
      label: 'Gender',
      type: 'select',
      defaultValue: 'male',
      options: [
        { value: 'male', label: 'Male' },
        { value: 'female', label: 'Female' },
        { value: 'other', label: 'Other' },
      ],
    },
    { name: 'dob', label: 'Date of birth', type: 'date' },
    { name: 'classId', label: 'Class', type: 'select', required: true, options: classOptions },
    { name: 'sectionId', label: 'Section', type: 'select', options: sectionOptions },
    { name: 'rollNo', label: 'Roll number', help: 'Leave blank to auto-generate' },
    { name: 'admissionNo', label: 'Admission number', help: 'Leave blank to auto-generate', disabledOnEdit: true },
    { name: 'bloodGroup', label: 'Blood group', placeholder: 'O+' },
    {
      name: 'academicYearId',
      label: 'Academic session',
      type: 'select',
      options: years.map((y) => ({ value: String(y._id), label: y.name })),
    },
    { name: 'guardianName', label: 'Guardian name' },
    { name: 'guardianRelation', label: 'Guardian relation', placeholder: 'Father' },
    { name: 'guardianPhone', label: 'Guardian phone', type: 'tel' },
    { name: 'guardianEmail', label: 'Guardian email', type: 'email' },
    { name: 'guardianOccupation', label: 'Guardian occupation' },
    { name: 'guardianCnic', label: 'Guardian CNIC' },
    { name: 'phone', label: 'Student phone', type: 'tel' },
    { name: 'email', label: 'Student email', type: 'email', help: 'Used to create the student login' },
    { name: 'address', label: 'Address', type: 'textarea' },
    { name: 'city', label: 'City' },
    { name: 'admissionDate', label: 'Admission date', type: 'date' },
    {
      name: 'status',
      label: 'Status',
      type: 'select',
      defaultValue: 'active',
      options: ['active', 'left', 'graduated', 'transferred', 'suspended'].map((s) => ({ value: s, label: s })),
    },
    { name: 'discountPercent', label: 'Fee discount %', type: 'number', min: 0, defaultValue: 0 },
    {
      name: 'transportRouteId',
      label: 'Transport route',
      type: 'select',
      options: routes.map((r) => ({ value: String(r._id), label: r.name })),
    },
    {
      name: 'hostelRoomId',
      label: 'Hostel room',
      type: 'select',
      options: rooms.map((r) => ({ value: String(r._id), label: r.roomNo })),
    },
    { name: 'emergencyContact', label: 'Emergency contact' },
    { name: 'notes', label: 'Notes', type: 'textarea' },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Students"
        description="Admissions, class placement, guardian details and login accounts. Admission numbers and passwords are generated automatically."
      />
      <CrudManager
        entity="Students"
        rows={plain(rows)}
        columns={columns}
        fields={fields}
        createAction={createStudent}
        updateAction={updateStudent}
        deleteAction={deleteStudent}
        viewBasePath="/admin/students"
        exportName="students"
        searchPlaceholder="Search by name, admission no, guardian…"
        createLabel="Add student"
        emptyDescription="Add your first admission or import a CSV of students."
        toolbar={<StudentTools classes={classOptions} />}
        pageSize={12}
      />
    </div>
  );
}
