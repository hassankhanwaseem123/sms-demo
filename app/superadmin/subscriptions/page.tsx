import { requireRole } from '@/lib/session';
import { connectDB } from '@/lib/db';
import { Plan, School, Subscription } from '@/models';
import { PageHeader } from '@/components/ui/states';
import { SubscriptionManager, type SubscriptionRow } from '@/components/superadmin/subscription-manager';
import { plain } from '@/lib/serialize';
import { formatCurrency } from '@/lib/utils';

export const metadata = { title: 'Subscriptions' };

export default async function SubscriptionsPage() {
  await requireRole(['superadmin']);
  await connectDB();

  const [subscriptions, schools, plans, totals] = await Promise.all([
    Subscription.find({ isDeleted: false })
      .populate('schoolId', 'name')
      .populate('planId', 'name')
      .sort({ createdAt: -1 })
      .lean(),
    School.find({ isDeleted: false }).select('name').sort({ name: 1 }).lean(),
    Plan.find({ isDeleted: false }).sort({ price: 1 }).lean(),
    Subscription.aggregate([
      { $match: { isDeleted: false, paymentStatus: 'paid' } },
      { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]),
  ]);

  const rows: SubscriptionRow[] = subscriptions.map((sub) => ({
    _id: String(sub._id),
    invoiceNo: sub.invoiceNo,
    schoolId: String(sub.schoolId),
    schoolName: (sub.schoolId as unknown as { name?: string })?.name ?? 'Unknown school',
    planName: (sub.planId as unknown as { name?: string })?.name ?? 'Custom',
    amount: sub.amount,
    startDate: new Date(sub.startDate).toISOString(),
    endDate: new Date(sub.endDate).toISOString(),
    status: sub.status,
    paymentStatus: sub.paymentStatus,
    method: sub.method,
    paidAt: sub.paidAt ? new Date(sub.paidAt).toISOString() : null,
  }));

  const total = totals[0]?.total ?? 0;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Subscriptions & billing"
        description={`${formatCurrency(total)} collected across ${totals[0]?.count ?? 0} paid invoice(s). Record plan renewals and track payment status.`}
      />
      <SubscriptionManager
        rows={plain(rows)}
        schools={schools.map((school) => ({ value: String(school._id), label: school.name }))}
        plans={plans.map((plan) => ({
          value: String(plan._id),
          label: `${plan.name} — ${formatCurrency(plan.price)} / ${plan.billingCycle}`,
          price: plan.price,
          durationDays: plan.durationDays ?? 30,
        }))}
      />
    </div>
  );
}
