import dotenv from 'dotenv';
import path from 'path';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { User, School, AcademicYear, Class, Section, Subject, Teacher, Student, FeeHead, FeeStructure, FeeVoucher, Attendance } from '../models';

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });
if (!process.env.MONGODB_URI) dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const MONGODB_URI = process.env.MONGODB_URI;
if (!MONGODB_URI) throw new Error('MONGODB_URI not set');

async function main() {
  await mongoose.connect(MONGODB_URI as string, { bufferCommands: false });
  console.log('Connected to DB');

  // clear demo data
  await Promise.all([
    User.deleteMany({}),
    School.deleteMany({}),
    AcademicYear.deleteMany({}),
    Class.deleteMany({}),
    Section.deleteMany({}),
    Subject.deleteMany({}),
    Teacher.deleteMany({}),
    Student.deleteMany({}),
    FeeHead.deleteMany({}),
    FeeStructure.deleteMany({}),
    FeeVoucher.deleteMany({}),
    Attendance.deleteMany({}),
  ]);

  const superadminEmail = process.env.SEED_SUPERADMIN_EMAIL || 'superadmin@schoolpro.dev';
  const superadminPassword = process.env.SEED_SUPERADMIN_PASSWORD || 'SuperAdmin@123';
  const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@demoschool.dev';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'Admin@123';
  const teacherPassword = process.env.SEED_TEACHER_PASSWORD || 'Teacher@123';
  const studentPassword = process.env.SEED_STUDENT_PASSWORD || 'Student@123';

  const superadminHash = await bcrypt.hash(superadminPassword, 10);
  const adminHash = await bcrypt.hash(adminPassword, 10);
  const teacherHash = await bcrypt.hash(teacherPassword, 10);
  const studentHash = await bcrypt.hash(studentPassword, 10);

  const superadmin = await User.create({
    name: 'Super Admin',
    email: superadminEmail,
    passwordHash: superadminHash,
    role: 'superadmin',
  });

  const school = await School.create({
    name: 'Demo School',
    slug: 'demo-school',
    email: adminEmail,
    createdBy: superadmin._id,
  });

  const admin = await User.create({
    name: 'Demo Admin',
    email: adminEmail,
    passwordHash: adminHash,
    role: 'admin',
    schoolId: school._id,
  });

  const academicYear = await AcademicYear.create({
    schoolId: school._id,
    name: '2026-2027',
    startDate: new Date('2026-08-01'),
    endDate: new Date('2027-07-31'),
    isCurrent: true,
  });

  const classes = [];
  for (let i = 1; i <= 3; i++) {
    const c = await Class.create({
      schoolId: school._id,
      name: `Class ${i}`,
      numericOrder: i,
      academicYearId: academicYear._id,
    });
    classes.push(c);
  }

  const sections: any[] = [];
  for (const c of classes) {
    const s = await Section.create({
      schoolId: school._id,
      classId: c._id,
      name: 'A',
      capacity: 40,
    });
    sections.push(s);
  }

  const subjects = [];
  for (const name of ['Math', 'English', 'Science']) {
    const sub = await Subject.create({
      schoolId: school._id,
      name,
      code: name.toUpperCase().slice(0, 3),
      classIds: classes.map((c) => c._id),
    });
    subjects.push(sub);
  }

  const teachers = [];
  for (let i = 1; i <= 3; i++) {
    const email = i === 1 ? 'teacher@demoschool.dev' : `teacher${i}@demoschool.dev`;
    const t = await Teacher.create({
      schoolId: school._id,
      employeeId: `T${i}`,
      firstName: `Teacher${i}`,
      lastName: 'Demo',
      email,
    });
    teachers.push(t);
    await User.create({
      name: `Teacher${i} Demo`,
      email,
      passwordHash: teacherHash,
      role: 'teacher',
      schoolId: school._id,
      teacherId: t._id,
    });
  }

  const students = [];
  for (let i = 1; i <= 10; i++) {
    const email = i === 1 ? 'student@demoschool.dev' : `student${i}@demoschool.dev`;
    const cls = classes[(i - 1) % classes.length];
    const sec = sections[(i - 1) % sections.length];
    const s = await Student.create({
      schoolId: school._id,
      admissionNo: `ADM${i}`,
      rollNo: String(i),
      firstName: `Student${i}`,
      lastName: 'Demo',
      classId: cls._id,
      sectionId: sec._id,
      academicYearId: academicYear._id,
    });
    students.push(s);
    await User.create({
      name: `Student${i} Demo`,
      email,
      passwordHash: studentHash,
      role: 'student',
      schoolId: school._id,
      studentId: s._id,
    });
  }

  // fee heads
  const heads = ['Tuition', 'Admission', 'Exam'];
  const feeHeads = [];
  for (const h of heads) {
    const fh = await FeeHead.create({ schoolId: school._id, name: h, defaultAmount: 1000 });
    feeHeads.push(fh);
  }

  // fee structure per class
  for (const c of classes) {
    await FeeStructure.create({
      schoolId: school._id,
      classId: c._id,
      academicYearId: academicYear._id,
      tuition: 5000,
      admission: 2000,
      exam: 1000,
    });
  }

  // vouchers for first 3 students
  for (let i = 0; i < 3; i++) {
    const st = students[i];
    const cls = classes.find((c) => c._id.equals(st.classId))!;
    const sec = sections.find((s) => s._id.equals(st.sectionId))!;
    await FeeVoucher.create({
      schoolId: school._id,
      voucherNo: `V-${i + 1}`,
      studentId: st._id,
      classId: cls._id,
      sectionId: sec._id,
      academicYearId: academicYear._id,
      periodKey: '2026-09',
      periodLabel: 'September 2026',
      items: [{ head: 'Tuition', amount: 5000 }],
      subtotal: 5000,
      total: 5000,
      dueDate: new Date('2026-09-10'),
    });
  }

  // attendance for first class/section today
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const recs = students.filter((s) => s.classId.equals(classes[0]._id)).map((s) => ({
    studentId: s._id,
    status: 'present',
  }));
  await Attendance.create({
    schoolId: school._id,
    date: today,
    classId: classes[0]._id,
    sectionId: sections[0]._id,
    records: recs,
    markedBy: admin._id,
  });

  console.log('\nSeeded successfully. Logins:');
  console.log(`Superadmin: ${superadminEmail} / ${superadminPassword}`);
  console.log(`Admin: ${adminEmail} / ${adminPassword}`);
  console.log(`Teacher1: teacher@demoschool.dev / ${teacherPassword}`);
  for (let i = 2; i <= 3; i++) console.log(`Teacher${i}: teacher${i}@demoschool.dev / ${teacherPassword}`);
  console.log(`Student1: student@demoschool.dev / ${studentPassword}`);
  for (let i = 2; i <= 10; i++) console.log(`Student${i}: student${i}@demoschool.dev / ${studentPassword}`);

  await mongoose.disconnect();
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});