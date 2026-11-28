import { requireRole } from '@/lib/session';
import { connectDB } from '@/lib/db';
import { Salary, School } from '@/models';
import { PageHeader } from '@/components/ui/states';
import { PayrollManager, type SalaryRow } from '@/components/admin/payroll-manager';
import { plain } from '@/lib/serialize';

export const metadata = { title: 'Payroll' };

export default async function PayrollPage() {
  const user = await requireRole(['admin', 'accountant']);
  await connectDB();
  if (!user.schoolId) return null;

  const [salaries, school] = await Promise.all([
    Salary.find({ schoolId: user.schoolId, isDeleted: false }).sort({ month: -1, staffName: 1 }).limit(1000).lean(),
    School.findById(user.schoolId).lean(),
  ]);

  const rows: SalaryRow[] = salaries.map((salary) => ({
    _id: String(salary._id),
    staffName: salary.staffName,
    staffType: salary.staffType,
    month: salary.month,
    basic: salary.basic,
    allowances: salary.allowances,
    bonus: salary.bonus,
    deductions: salary.deductions,
    net: salary.net,
    status: salary.status,
    paidAt: salary.paidAt ? new Date(salary.paidAt).toISOString() : null,
  }));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Payroll"
        description="Generate monthly salary runs, mark payments and download payslips."
      />
      <PayrollManager rows={plain(rows)} school={plain(school ?? {})} />
    </div>
  );
}
