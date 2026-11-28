import { Types } from 'mongoose';
import { requireRole } from '@/lib/session';
import { connectDB } from '@/lib/db';
import { Attendance, Class, Exam, FeePayment, FeeVoucher, Mark, Salary, School, Section, Student } from '@/models';
import { PageHeader } from '@/components/ui/states';
import {
  ReportsManager,
  type AttendanceReportRow,
  type DefaulterRow,
  type ExamReportRow,
  type FeeReportRow,
  type PayrollReportRow,
  type StrengthReportRow,
} from '@/components/admin/reports-manager';
import { monthKeys, monthShortLabel, startOfMonth } from '@/lib/serialize';
import { plain } from '@/lib/serialize';

export const metadata = { title: 'Reports' };

export default async function ReportsPage() {
  const user = await requireRole(['admin', 'accountant', 'receptionist']);
  await connectDB();
  if (!user.schoolId) return null;
  const schoolId = user.schoolId;
  const schoolObjectId = new Types.ObjectId(schoolId);
  const monthStart = startOfMonth();

  const [school, classes, sections, feePayments, vouchers, attendance, marks, salaries, defaulters] = await Promise.all([
    School.findById(schoolId).lean(),
    Class.find({ schoolId, isDeleted: false }).sort({ numericOrder: 1 }).lean(),
    Section.find({ schoolId, isDeleted: false }).lean(),
    FeePayment.aggregate([
      { $match: { schoolId: schoolObjectId, isDeleted: false } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$paidAt' } },
          total: { $sum: '$amount' },
        },
      },
    ]),
    FeeVoucher.aggregate([
      { $match: { schoolId: schoolObjectId, isDeleted: false, status: { $ne: 'waived' } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$dueDate' } },
          total: { $sum: '$total' },
        },
      },
    ]),
    Attendance.aggregate([
      { $match: { schoolId: schoolObjectId, isDeleted: false, date: { $gte: monthStart } } },
      { $unwind: '$records' },
      { $group: { _id: { classId: '$classId', status: '$records.status' }, count: { $sum: 1 } } },
    ]),
    Mark.aggregate([
      { $match: { schoolId: schoolObjectId, isDeleted: false, isAbsent: false } },
      {
        $group: {
          _id: '$examId',
          students: { $addToSet: '$studentId' },
          average: { $avg: { $multiply: [{ $divide: ['$obtained', '$total'] }, 100] } },
          highest: { $max: { $multiply: [{ $divide: ['$obtained', '$total'] }, 100] } },
          passCount: {
            $sum: {
              $cond: [{ $gte: [{ $divide: ['$obtained', '$total'] }, 0.4] }, 1, 0],
            },
          },
          totalCount: { $sum: 1 },
        },
      },
    ]),
    Salary.aggregate([
      { $match: { schoolId: schoolObjectId, isDeleted: false } },
      {
        $group: {
          _id: '$month',
          gross: { $sum: '$net' },
          paid: { $sum: { $cond: [{ $eq: ['$status', 'paid'] }, '$net', 0] } },
        },
      },
      { $sort: { _id: -1 } },
      { $limit: 12 },
    ]),
    FeeVoucher.aggregate([
      {
        $match: {
          schoolId: schoolObjectId,
          isDeleted: false,
          status: { $in: ['unpaid', 'partial'] },
        },
      },
      {
        $group: {
          _id: '$studentId',
          vouchers: { $sum: 1 },
          outstanding: { $sum: { $subtract: ['$total', '$paidAmount'] } },
        },
      },
      { $sort: { outstanding: -1 } },
      { $limit: 100 },
    ]),
  ]);

  const exams = await Exam.find({
    schoolId,
    isDeleted: false,
    _id: { $in: marks.map((row) => row._id) },
  })
    .select('name')
    .lean();
  const examNames = new Map(exams.map((exam) => [String(exam._id), exam.name]));

  const classNames = new Map(classes.map((cls) => [String(cls._id), cls.name]));

  const feeMap = new Map(feePayments.map((row) => [row._id as string, row.total as number]));
  const billedMap = new Map(vouchers.map((row) => [row._id as string, row.total as number]));
  const feeRows: FeeReportRow[] = monthKeys(6).map((key) => {
    const collected = feeMap.get(key) ?? 0;
    const billed = billedMap.get(key) ?? 0;
    return {
      month: `${monthShortLabel(key)} ${key.slice(0, 4)}`,
      billed,
      collected,
      outstanding: Math.max(0, billed - collected),
    };
  });

  const attendanceMap = new Map<string, { present: number; absent: number; late: number; leave: number }>();
  for (const row of attendance) {
    const classId = String(row._id.classId);
    const bucket = attendanceMap.get(classId) ?? { present: 0, absent: 0, late: 0, leave: 0 };
    const status = row._id.status as keyof typeof bucket;
    bucket[status] = (bucket[status] ?? 0) + (row.count as number);
    attendanceMap.set(classId, bucket);
  }
  const attendanceRows: AttendanceReportRow[] = Array.from(attendanceMap.entries()).map(([classId, bucket]) => {
    const total = bucket.present + bucket.absent + bucket.late + bucket.leave;
    return {
      className: classNames.get(classId) ?? 'Class',
      ...bucket,
      percentage: total ? Math.round(((bucket.present + bucket.late) / total) * 100) : 0,
    };
  });

  const examRows: ExamReportRow[] = marks.map((row) => ({
    exam: examNames.get(String(row._id)) ?? 'Exam',
    students: (row.students ?? []).length,
    average: Math.round((row.average ?? 0) * 10) / 10,
    highest: Math.round((row.highest ?? 0) * 10) / 10,
    passRate: row.totalCount ? Math.round(((row.passCount ?? 0) / row.totalCount) * 100) : 0,
  }));

  const payrollRows: PayrollReportRow[] = salaries.map((row) => ({
    month: String(row._id),
    gross: row.gross ?? 0,
    paid: row.paid ?? 0,
    pending: Math.max(0, (row.gross ?? 0) - (row.paid ?? 0)),
  }));

  const sectionCounts = new Map<string, number>();
  for (const section of sections) {
    const key = String(section.classId);
    sectionCounts.set(key, (sectionCounts.get(key) ?? 0) + 1);
  }

  const studentCounts = await Student.aggregate([
    { $match: { schoolId: schoolObjectId, isDeleted: false, status: 'active' } },
    { $group: { _id: '$classId', count: { $sum: 1 } } },
  ]);
  const studentCountMap = new Map(studentCounts.map((row) => [String(row._id), row.count as number]));

  const strengthRows: StrengthReportRow[] = classes.map((cls) => ({
    className: cls.name,
    sections: sectionCounts.get(String(cls._id)) ?? 0,
    students: studentCountMap.get(String(cls._id)) ?? 0,
  }));

  const defaulterStudents = await Student.find({
    schoolId,
    isDeleted: false,
    _id: { $in: defaulters.map((row) => row._id) },
  })
    .select('firstName lastName admissionNo classId')
    .populate('classId', 'name')
    .lean();
  const studentMap = new Map(defaulterStudents.map((student) => [String(student._id), student]));

  const defaulterRows: DefaulterRow[] = defaulters.map((row) => {
    const student = studentMap.get(String(row._id));
    return {
      studentName: `${student?.firstName ?? ''} ${student?.lastName ?? ''}`.trim() || 'Student',
      admissionNo: student?.admissionNo ?? '',
      className: (student?.classId as unknown as { name?: string })?.name ?? '',
      vouchers: row.vouchers ?? 0,
      outstanding: row.outstanding ?? 0,
    };
  });

  const currency = school?.settings?.currency ?? 'PKR';

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reports"
        description="Fee collection, attendance, exam performance, payroll and defaulters — ready to export as PDF or CSV."
      />
      <ReportsManager
        schoolName={school?.name ?? 'School'}
        currency={currency}
        feeRows={plain(feeRows)}
        attendanceRows={plain(attendanceRows)}
        examRows={plain(examRows)}
        payrollRows={plain(payrollRows)}
        strengthRows={plain(strengthRows)}
        defaulterRows={plain(defaulterRows)}
      />
    </div>
  );
}
