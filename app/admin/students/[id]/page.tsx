import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, CalendarCheck, GraduationCap, Mail, MapPin, Phone, User } from 'lucide-react';
import { requireRole } from '@/lib/session';
import { connectDB } from '@/lib/db';
import { Attendance, Class, FeeVoucher, School, Section, Student } from '@/models';
import { PageHeader } from '@/components/ui/states';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { StudentDetailActions } from '@/components/admin/student-detail-actions';
import { formatCurrency, formatDate, percent } from '@/lib/utils';

export default async function StudentDetailPage({ params }: { params: { id: string } }) {
  const user = await requireRole(['admin', 'accountant', 'receptionist', 'teacher']);
  await connectDB();
  if (!user.schoolId) return null;

  const student = await Student.findOne({ _id: params.id, schoolId: user.schoolId, isDeleted: false }).lean();
  if (!student) notFound();

  const [cls, section, school, vouchers, attendanceDocs] = await Promise.all([
    Class.findById(student.classId).lean(),
    student.sectionId ? Section.findById(student.sectionId).lean() : null,
    School.findById(user.schoolId).lean(),
    FeeVoucher.find({ schoolId: user.schoolId, studentId: student._id, isDeleted: false })
      .sort({ dueDate: -1 })
      .limit(12)
      .lean(),
    Attendance.find({ schoolId: user.schoolId, isDeleted: false }).sort({ date: -1 }).limit(90).lean(),
  ]);

  let present = 0;
  let marked = 0;
  for (const doc of attendanceDocs) {
    const record = (doc.records ?? []).find((r) => String(r.studentId) === String(student._id));
    if (record) {
      marked += 1;
      if (record.status === 'present' || record.status === 'late') present += 1;
    }
  }

  const dues = vouchers
    .filter((v) => v.status === 'unpaid' || v.status === 'partial')
    .reduce((sum, v) => sum + Math.max(0, (v.total ?? 0) - (v.paidAmount ?? 0)), 0);

  const plainStudent = JSON.parse(JSON.stringify(student));
  const plainSchool = JSON.parse(JSON.stringify(school ?? {}));

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href="/admin/students">
            <ArrowLeft className="h-4 w-4" /> Students
          </Link>
        </Button>
      </div>

      <div className="flex flex-col gap-4 rounded-xl border bg-card p-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-4">
          <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-full bg-primary/10 text-primary">
            {student.photo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={student.photo} alt={student.firstName} className="h-full w-full object-cover" />
            ) : (
              <User className="h-7 w-7" />
            )}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold">
                {student.firstName} {student.lastName}
              </h1>
              <StatusBadge status={student.status} />
            </div>
            <p className="text-sm text-muted-foreground">
              {student.admissionNo} · Roll {student.rollNo || '—'} · {cls?.name ?? 'Class'}{' '}
              {section ? `(${section.name})` : ''}
            </p>
            <div className="mt-2 flex flex-wrap gap-3 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <Phone className="h-3 w-3" /> {student.phone || student.guardian?.phone || '—'}
              </span>
              <span className="inline-flex items-center gap-1">
                <Mail className="h-3 w-3" /> {student.email || '—'}
              </span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3 w-3" /> {student.city || student.address || '—'}
              </span>
            </div>
          </div>
        </div>
        <div className="flex flex-col items-start gap-2 sm:items-end">
          <Badge variant="outline">Admitted {formatDate(student.admissionDate)}</Badge>
          <p className="text-sm">
            Outstanding <strong className={dues > 0 ? 'text-amber-600' : 'text-emerald-600'}>{formatCurrency(dues)}</strong>
          </p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Personal details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <Row label="Gender" value={student.gender} />
            <Row label="Date of birth" value={formatDate(student.dob)} />
            <Row label="Blood group" value={student.bloodGroup || '—'} />
            <Row label="Discount" value={`${student.discountPercent ?? 0}%`} />
            <Row label="Emergency contact" value={student.emergencyContact || '—'} />
            <Row label="Previous school" value={student.previousSchool || '—'} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Guardian</CardTitle>
            <CardDescription>Primary contact for fee and attendance alerts</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <Row label="Name" value={student.guardian?.name || '—'} />
            <Row label="Relation" value={student.guardian?.relation || '—'} />
            <Row label="Phone" value={student.guardian?.phone || '—'} />
            <Row label="Email" value={student.guardian?.email || '—'} />
            <Row label="Occupation" value={student.guardian?.occupation || '—'} />
            <Row label="CNIC" value={student.guardian?.cnic || '—'} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Attendance & documents</CardTitle>
            <CardDescription>Last 90 days</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center gap-3 rounded-lg border p-3">
              <CalendarCheck className="h-5 w-5 text-emerald-600" />
              <div>
                <p className="text-lg font-bold">{percent(present, marked)}%</p>
                <p className="text-xs text-muted-foreground">
                  {present}/{marked} days present
                </p>
              </div>
            </div>
            <StudentDetailActions
              studentId={String(student._id)}
              status={student.status}
              documents={(plainStudent.documents ?? []) as never}
              school={plainSchool}
              student={plainStudent}
              className={cls?.name ?? ''}
              sectionName={section?.name ?? ''}
            />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Fee vouchers</CardTitle>
          <CardDescription>Recent billing history for this student</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="pb-2 pr-3 font-medium">Voucher</th>
                  <th className="pb-2 pr-3 font-medium">Period</th>
                  <th className="pb-2 pr-3 font-medium">Due</th>
                  <th className="pb-2 pr-3 font-medium">Total</th>
                  <th className="pb-2 pr-3 font-medium">Paid</th>
                  <th className="pb-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {vouchers.map((voucher) => (
                  <tr key={String(voucher._id)} className="border-b last:border-0">
                    <td className="py-2.5 pr-3 font-medium">{voucher.voucherNo}</td>
                    <td className="py-2.5 pr-3">{voucher.periodLabel}</td>
                    <td className="py-2.5 pr-3 text-muted-foreground">{formatDate(voucher.dueDate)}</td>
                    <td className="py-2.5 pr-3">{formatCurrency(voucher.total)}</td>
                    <td className="py-2.5 pr-3">{formatCurrency(voucher.paidAmount)}</td>
                    <td className="py-2.5">
                      <StatusBadge status={voucher.status} />
                    </td>
                  </tr>
                ))}
                {!vouchers.length ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-sm text-muted-foreground">
                      No vouchers generated yet.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function Row({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="text-muted-foreground">{label}</span>
      <span className="max-w-[60%] text-right font-medium capitalize">{value || '—'}</span>
    </div>
  );
}
