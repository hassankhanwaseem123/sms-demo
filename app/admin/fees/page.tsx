import { requireRole } from '@/lib/session';
import { connectDB } from '@/lib/db';
import { AcademicYear, Class, FeeHead, FeeStructure, FeeVoucher, School, Section, Student } from '@/models';
import { PageHeader } from '@/components/ui/states';
import { FeesManager, type VoucherRow } from '@/components/admin/fees-manager';
import { plain } from '@/lib/serialize';

export const metadata = { title: 'Fees' };

export default async function FeesPage() {
  const user = await requireRole(['admin', 'accountant']);
  await connectDB();
  if (!user.schoolId) return null;
  const schoolId = user.schoolId;

  const [vouchers, classes, sections, years, heads, structures, school, students] = await Promise.all([
    FeeVoucher.find({ schoolId, isDeleted: false })
      .populate('studentId', 'firstName lastName admissionNo')
      .populate('classId', 'name')
      .populate('sectionId', 'name')
      .sort({ createdAt: -1 })
      .limit(1500)
      .lean(),
    Class.find({ schoolId, isDeleted: false }).sort({ numericOrder: 1, name: 1 }).lean(),
    Section.find({ schoolId, isDeleted: false }).sort({ name: 1 }).lean(),
    AcademicYear.find({ schoolId, isDeleted: false }).sort({ startDate: -1 }).lean(),
    FeeHead.find({ schoolId, isDeleted: false }).sort({ name: 1 }).lean(),
    FeeStructure.find({ schoolId, isDeleted: false }).populate('classId', 'name').sort({ createdAt: -1 }).lean(),
    School.findById(schoolId).lean(),
    Student.find({ schoolId, isDeleted: false }).select('_id').lean(),
  ]);

  const rows: VoucherRow[] = vouchers.map((voucher) => {
    const student = voucher.studentId as unknown as { firstName?: string; lastName?: string; admissionNo?: string };
    return {
      _id: String(voucher._id),
      voucherNo: voucher.voucherNo,
      studentId: String((voucher.studentId as unknown as { _id?: string })?._id ?? voucher.studentId),
      studentName: `${student?.firstName ?? ''} ${student?.lastName ?? ''}`.trim() || 'Student',
      admissionNo: student?.admissionNo ?? '',
      className: (voucher.classId as unknown as { name?: string })?.name ?? '',
      sectionName: (voucher.sectionId as unknown as { name?: string })?.name ?? '',
      periodLabel: voucher.periodLabel,
      total: voucher.total,
      paidAmount: voucher.paidAmount,
      dueDate: new Date(voucher.dueDate).toISOString(),
      status: voucher.status,
      items: voucher.items ?? [],
      subtotal: voucher.subtotal,
      discount: voucher.discount,
      fine: voucher.fine,
      arrears: voucher.arrears,
    };
  });

  const classNames = new Map(classes.map((c) => [String(c._id), c.name]));

  const headRows = heads.map((head) => ({
    _id: String(head._id),
    name: head.name,
    code: head.code ?? '',
    type: head.type,
    defaultAmount: head.defaultAmount,
    description: head.description ?? '',
    isActive: head.isActive,
  }));

  const structureRows = structures.map((structure) => ({
    _id: String(structure._id),
    classId: String((structure.classId as unknown as { _id?: string })?._id ?? structure.classId),
    className: (structure.classId as unknown as { name?: string })?.name ?? classNames.get(String(structure.classId)) ?? '',
    academicYearId: structure.academicYearId ? String(structure.academicYearId) : '',
    tuition: structure.tuition,
    admission: structure.admission,
    exam: structure.exam,
    lab: structure.lab,
    library: structure.library,
    transport: structure.transport,
    misc: structure.misc,
    frequency: structure.frequency,
    siblingDiscountPercent: structure.siblingDiscountPercent,
    lateFeePerDay: structure.lateFeePerDay,
    dueDay: structure.dueDay,
    notes: structure.notes ?? '',
  }));

  const currency = school?.settings?.currency ?? 'PKR';

  return (
    <div className="space-y-5">
      <PageHeader
        title="Fees & billing"
        description={`${vouchers.length} voucher(s) across ${students.length} student(s). Generate monthly vouchers, collect payments and print receipts.`}
      />
      <FeesManager
        vouchers={plain(rows)}
        classes={classes.map((c) => ({ value: String(c._id), label: c.name }))}
        sections={sections.map((s) => ({ value: String(s._id), label: s.name, classId: String(s.classId) }))}
        years={years.map((y) => ({ value: String(y._id), label: y.name }))}
        heads={plain(headRows)}
        structures={plain(structureRows)}
        school={plain(school ?? {})}
        currency={currency}
      />
    </div>
  );
}
