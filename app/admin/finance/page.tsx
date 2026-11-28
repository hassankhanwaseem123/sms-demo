import { Types } from 'mongoose';
import { requireRole } from '@/lib/session';
import { connectDB } from '@/lib/db';
import { Expense, FeePayment, Income, Salary, School } from '@/models';
import { PageHeader } from '@/components/ui/states';
import { FinanceManager } from '@/components/admin/finance-manager';
import { plain, startOfMonth } from '@/lib/serialize';

export const metadata = { title: 'Finance' };

export default async function FinancePage() {
  const user = await requireRole(['admin', 'accountant']);
  await connectDB();
  if (!user.schoolId) return null;
  const schoolId = user.schoolId;
  const schoolObjectId = new Types.ObjectId(schoolId);
  const monthStart = startOfMonth();

  const [expenses, incomes, school, feeRows, incomeRows, expenseRows, payrollRows] = await Promise.all([
    Expense.find({ schoolId, isDeleted: false }).sort({ date: -1 }).limit(500).lean(),
    Income.find({ schoolId, isDeleted: false }).sort({ date: -1 }).limit(500).lean(),
    School.findById(schoolId).lean(),
    FeePayment.aggregate([
      { $match: { schoolId: schoolObjectId, isDeleted: false, paidAt: { $gte: monthStart } } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
    Income.aggregate([
      { $match: { schoolId: schoolObjectId, isDeleted: false, date: { $gte: monthStart } } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
    Expense.aggregate([
      { $match: { schoolId: schoolObjectId, isDeleted: false, date: { $gte: monthStart } } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
    Salary.aggregate([
      { $match: { schoolId: schoolObjectId, isDeleted: false, status: 'paid', paidAt: { $gte: monthStart } } },
      { $group: { _id: null, total: { $sum: '$net' } } },
    ]),
  ]);

  const expenseRowsPlain = expenses.map((expense) => ({
    _id: String(expense._id),
    title: expense.title,
    category: expense.category,
    amount: expense.amount,
    date: new Date(expense.date).toISOString(),
    method: expense.method,
    paidTo: expense.paidTo ?? '',
    reference: expense.reference ?? '',
    note: expense.note ?? '',
  }));

  const incomeRowsPlain = incomes.map((income) => ({
    _id: String(income._id),
    title: income.title,
    category: income.category,
    amount: income.amount,
    date: new Date(income.date).toISOString(),
    method: income.method,
    source: income.source ?? '',
    reference: income.reference ?? '',
    note: income.note ?? '',
  }));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Finance"
        description="Track expenses, other income and the current month's net position."
      />
      <FinanceManager
        expenses={plain(expenseRowsPlain)}
        incomes={plain(incomeRowsPlain)}
        totals={{
          fees: feeRows[0]?.total ?? 0,
          otherIncome: incomeRows[0]?.total ?? 0,
          expenses: expenseRows[0]?.total ?? 0,
          payroll: payrollRows[0]?.total ?? 0,
        }}
        currency={school?.settings?.currency ?? 'PKR'}
      />
    </div>
  );
}
