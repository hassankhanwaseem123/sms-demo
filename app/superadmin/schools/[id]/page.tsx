import { notFound } from 'next/navigation';
import Link from 'next/link';
import { Building2, GraduationCap, Users, Wallet, CalendarClock, ArrowLeft } from 'lucide-react';
import { requireRole } from '@/lib/session';
import { connectDB } from '@/lib/db';
import { School, Student, Teacher, Class, Subscription, Plan, AuditLog } from '@/models';
import { StatCard } from '@/components/stat-card';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { SchoolDetailActions } from '@/components/superadmin/school-detail-actions';
import { formatCurrency, formatDate } from '@/lib/utils';

export default async function SchoolDetailPage({ params }: { params: { id: string } }) {
  await requireRole(['superadmin']);
  await connectDB();

  const school = await School.findOne({ _id: params.id, isDeleted: false }).populate('planId', 'name price billingCycle').lean();
  if (!school) notFound();

  const [students, teachers, classes, subscriptions, revenueRows, recentStudents, auditLogs, plans] = await Promise.all([
    Student.countDocuments({ schoolId: school._id, isDeleted: false, status: 'active' }),
    Teacher.countDocuments({ schoolId: school._id, isDeleted: false, status: 'active' }),
    Class.countDocuments({ schoolId: school._id, isDeleted: false }),
    Subscription.find({ schoolId: school._id, isDeleted: false }).sort({ createdAt: -1 }).limit(10).lean(),
    Subscription.aggregate([
      { $match: { schoolId: school._id, isDeleted: false, paymentStatus: 'paid' } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
    Student.find({ schoolId: school._id, isDeleted: false }).sort({ createdAt: -1 }).limit(5).lean(),
    AuditLog.find({ schoolId: school._id }).sort({ createdAt: -1 }).limit(8).lean(),
    Plan.find({ isDeleted: false }).lean(),
  ]);

  const revenue = revenueRows[0]?.total ?? 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href="/superadmin/schools">
            <ArrowLeft className="h-4 w-4" /> Schools
          </Link>
        </Button>
      </div>

      <div className="flex flex-col gap-4 rounded-xl border bg-card p-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-primary/10 p-3 text-primary">
            <Building2 className="h-6 w-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold">{school.name}</h1>
              <StatusBadge status={school.isActive ? school.planStatus : 'suspended'} />
              <Badge variant="outline">{school.type}</Badge>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              /{school.slug} · {school.email || 'no email'} · {school.phone || 'no phone'}
            </p>
            <p className="text-xs text-muted-foreground">
              {school.address || 'No address'} {school.city ? `, ${school.city}` : ''}
            </p>
          </div>
        </div>
        <SchoolDetailActions
          schoolId={String(school._id)}
          schoolName={school.name}
          isActive={Boolean(school.isActive)}
          plans={plans.map((plan) => ({
            value: String(plan._id),
            label: `${plan.name} — ${formatCurrency(plan.price)} / ${plan.billingCycle}`,
            price: plan.price,
          }))}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Students" value={students} icon={Users} tone="primary" />
        <StatCard title="Teachers" value={teachers} icon={GraduationCap} tone="violet" />
        <StatCard title="Classes" value={classes} icon={Building2} tone="sky" />
        <StatCard title="Revenue collected" value={formatCurrency(revenue)} icon={Wallet} tone="emerald" />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Subscription</CardTitle>
            <CardDescription>Current plan and expiry</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Plan</span>
              <span className="font-medium">{(school.planId as unknown as { name?: string })?.name ?? 'No plan'}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Status</span>
              <StatusBadge status={school.planStatus} />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Expires</span>
              <span className="font-medium">{formatDate(school.planExpiry)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Created</span>
              <span>{formatDate(school.createdAt)}</span>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Subscription invoices</CardTitle>
              <CardDescription>Recent billing history</CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/superadmin/subscriptions">
                <CalendarClock className="h-4 w-4" /> All invoices
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-2">
            {subscriptions.length ? (
              subscriptions.map((sub) => (
                <div key={String(sub._id)} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                  <div>
                    <p className="font-medium">{sub.invoiceNo}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatDate(sub.startDate)} → {formatDate(sub.endDate)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-medium">{formatCurrency(sub.amount)}</p>
                    <StatusBadge status={sub.paymentStatus} />
                  </div>
                </div>
              ))
            ) : (
              <p className="py-6 text-center text-sm text-muted-foreground">No invoices recorded yet</p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Recent admissions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {recentStudents.length ? (
              recentStudents.map((student) => (
                <div key={String(student._id)} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                  <span>
                    {student.firstName} {student.lastName}
                  </span>
                  <span className="text-xs text-muted-foreground">{student.admissionNo}</span>
                </div>
              ))
            ) : (
              <p className="py-6 text-center text-sm text-muted-foreground">No students yet</p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Recent activity</CardTitle>
            <CardDescription>Audit trail for this school</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {auditLogs.length ? (
              auditLogs.map((log) => (
                <div key={String(log._id)} className="flex items-center justify-between gap-3 rounded-lg border p-2.5 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{log.action.replace(/_/g, ' ')}</p>
                    <p className="truncate text-muted-foreground">
                      {log.userEmail} · {log.entity}
                    </p>
                  </div>
                  <span className="shrink-0 text-muted-foreground">{formatDate(log.createdAt, true)}</span>
                </div>
              ))
            ) : (
              <p className="py-6 text-center text-sm text-muted-foreground">No activity yet</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
