import { requireRole } from '@/lib/session';
import { connectDB } from '@/lib/db';
import { Plan, School } from '@/models';
import { PageHeader } from '@/components/ui/states';
import { CrudManager, type CrudColumn, type CrudField } from '@/components/crud-manager';
import { createPlan, updatePlan, deletePlan } from '@/actions/superadmin';
import { plain } from '@/lib/serialize';

export const metadata = { title: 'Subscription plans' };

const columns: CrudColumn[] = [
  { key: 'name', header: 'Plan', subKey: 'description' },
  { key: 'price', header: 'Price', type: 'currency' },
  { key: 'billingCycle', header: 'Billing', type: 'badge' },
  { key: 'limitsStudents', header: 'Student limit', type: 'number' },
  { key: 'limitsTeachers', header: 'Teacher limit', type: 'number' },
  { key: 'features', header: 'Features', type: 'array' },
  { key: 'schools', header: 'Schools', type: 'number' },
  { key: 'isActive', header: 'Active', type: 'boolean' },
];

const fields: CrudField[] = [
  { name: 'name', label: 'Plan name', required: true, placeholder: 'Pro' },
  { name: 'price', label: 'Price', type: 'number', min: 0, defaultValue: 0 },
  {
    name: 'currency',
    label: 'Currency',
    type: 'select',
    defaultValue: 'PKR',
    options: ['PKR', 'INR', 'USD', 'AED', 'GBP', 'EUR', 'SAR'].map((c) => ({ value: c, label: c })),
  },
  {
    name: 'billingCycle',
    label: 'Billing cycle',
    type: 'select',
    defaultValue: 'monthly',
    options: [
      { value: 'monthly', label: 'Monthly' },
      { value: 'quarterly', label: 'Quarterly' },
      { value: 'yearly', label: 'Yearly' },
    ],
  },
  { name: 'durationDays', label: 'Duration (days)', type: 'number', defaultValue: 30 },
  { name: 'limitsStudents', label: 'Student limit', type: 'number', defaultValue: 500 },
  { name: 'limitsTeachers', label: 'Teacher limit', type: 'number', defaultValue: 50 },
  { name: 'limitsStorageMb', label: 'Storage limit (MB)', type: 'number', defaultValue: 2048 },
  {
    name: 'features',
    label: 'Features',
    type: 'json',
    placeholder: '["Attendance","Exams","Fees","Payroll"]',
    help: 'JSON array of feature names',
  },
  { name: 'description', label: 'Description', type: 'textarea', span: 2 },
  { name: 'isActive', label: 'Active', type: 'checkbox', defaultValue: true },
];

export default async function PlansPage() {
  await requireRole(['superadmin']);
  await connectDB();

  const [plans, schoolCounts] = await Promise.all([
    Plan.find({ isDeleted: false }).sort({ price: 1 }).lean(),
    School.aggregate([
      { $match: { isDeleted: false, planId: { $ne: null } } },
      { $group: { _id: '$planId', count: { $sum: 1 } } },
    ]),
  ]);
  const countMap = new Map(schoolCounts.map((r) => [String(r._id), r.count as number]));

  const rows = plans.map((plan) => ({
    _id: String(plan._id),
    name: plan.name,
    description: plan.description ?? '',
    price: plan.price,
    currency: plan.currency ?? 'PKR',
    billingCycle: plan.billingCycle,
    durationDays: plan.durationDays,
    limitsStudents: plan.limits?.students ?? 0,
    limitsTeachers: plan.limits?.teachers ?? 0,
    limitsStorageMb: plan.limits?.storageMb ?? 0,
    features: plan.features ?? [],
    isActive: plan.isActive,
    schools: countMap.get(String(plan._id)) ?? 0,
  }));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Subscription plans"
        description="Define pricing, limits and features. Plans are assigned to schools from the school detail page."
      />
      <CrudManager
        entity="Plans"
        rows={plain(rows)}
        columns={columns}
        fields={fields}
        createAction={createPlan}
        updateAction={updatePlan}
        deleteAction={deletePlan}
        currency="PKR"
        exportName="plans"
        searchPlaceholder="Search plans…"
        createLabel="Add plan"
      />
    </div>
  );
}
