import { requireRole } from '@/lib/session';
import { connectDB } from '@/lib/db';
import { School, Student, Teacher, Subscription, Plan } from '@/models';
import { PageHeader } from '@/components/ui/states';
import { SchoolManager, type SchoolRow } from '@/components/superadmin/school-manager';
import { plain } from '@/lib/serialize';

export const metadata = { title: 'Schools' };

export default async function SchoolsPage() {
  await requireRole(['superadmin']);
  await connectDB();

  const [schools, plans, studentCounts, teacherCounts, revenue] = await Promise.all([
    School.find({ isDeleted: false }).populate('planId', 'name').sort({ createdAt: -1 }).lean(),
    Plan.find({ isDeleted: false }).sort({ price: 1 }).lean(),
    Student.aggregate([
      { $match: { isDeleted: false, status: 'active' } },
      { $group: { _id: '$schoolId', count: { $sum: 1 } } },
    ]),
    Teacher.aggregate([
      { $match: { isDeleted: false, status: 'active' } },
      { $group: { _id: '$schoolId', count: { $sum: 1 } } },
    ]),
    Subscription.aggregate([
      { $match: { isDeleted: false, paymentStatus: 'paid' } },
      { $group: { _id: '$schoolId', total: { $sum: '$amount' } } },
    ]),
  ]);

  const studentMap = new Map(studentCounts.map((r) => [String(r._id), r.count as number]));
  const teacherMap = new Map(teacherCounts.map((r) => [String(r._id), r.count as number]));
  const revenueMap = new Map(revenue.map((r) => [String(r._id), r.total as number]));

  const rows: SchoolRow[] = schools.map((school) => ({
    _id: String(school._id),
    name: school.name,
    type: school.type,
    slug: school.slug,
    email: school.email ?? '',
    phone: school.phone ?? '',
    city: school.city ?? '',
    planName: (school.planId as unknown as { name?: string })?.name ?? '',
    planStatus: school.planStatus ?? 'trial',
    planExpiry: school.planExpiry ? new Date(school.planExpiry).toISOString() : null,
    isActive: Boolean(school.isActive),
    students: studentMap.get(String(school._id)) ?? 0,
    teachers: teacherMap.get(String(school._id)) ?? 0,
    revenue: revenueMap.get(String(school._id)) ?? 0,
  }));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Schools & institutes"
        description="Onboard schools, manage subscriptions, suspend access and impersonate administrators."
      />
      <SchoolManager
        rows={plain(rows)}
        plans={plans.map((plan) => ({ value: String(plan._id), label: `${plan.name} — ${plan.price}/${plan.billingCycle}` }))}
      />
    </div>
  );
}
