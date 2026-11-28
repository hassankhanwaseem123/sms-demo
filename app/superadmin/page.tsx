import Link from 'next/link';
import {
  ArrowRight,
  Building2,
  CalendarClock,
  CreditCard,
  GraduationCap,
  Layers,
  TrendingUp,
  Users,
} from 'lucide-react';
import { requireRole } from '@/lib/session';
import { connectDB } from '@/lib/db';
import { School, Student, Teacher, Subscription, Plan } from '@/models';
import { StatCard } from '@/components/stat-card';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/badge';
import { BarsChart, DonutChart, TrendChart } from '@/components/charts';
import { formatCurrency, formatDate } from '@/lib/utils';
import { monthKeys, monthShortLabel } from '@/lib/serialize';

export const metadata = { title: 'Platform dashboard' };

export default async function SuperAdminDashboard() {
  const user = await requireRole(['superadmin']);
  await connectDB();

  const now = new Date();
  const months = monthKeys(6);
  const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);
  const in30Days = new Date(now.getTime() + 30 * 86400000);

  const [
    totalSchools,
    activeSchools,
    totalStudents,
    totalTeachers,
    revenueRows,
    schoolGrowth,
    studentGrowth,
    revenueByMonth,
    planGroups,
    recentSchools,
    expiringSchools,
    planCount,
  ] = await Promise.all([
    School.countDocuments({ isDeleted: false }),
    School.countDocuments({ isDeleted: false, isActive: true }),
    Student.countDocuments({ isDeleted: false, status: 'active' }),
    Teacher.countDocuments({ isDeleted: false, status: 'active' }),
    Subscription.aggregate([
      { $match: { isDeleted: false, paymentStatus: 'paid' } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
    School.aggregate([
      { $match: { isDeleted: false, createdAt: { $gte: sixMonthsAgo } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } }, count: { $sum: 1 } } },
    ]),
    Student.aggregate([
      { $match: { isDeleted: false, createdAt: { $gte: sixMonthsAgo } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } }, count: { $sum: 1 } } },
    ]),
    Subscription.aggregate([
      { $match: { isDeleted: false, paymentStatus: 'paid', paidAt: { $gte: sixMonthsAgo } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$paidAt' } },
          amount: { $sum: '$amount' },
        },
      },
    ]),
    School.aggregate([{ $match: { isDeleted: false } }, { $group: { _id: '$planStatus', count: { $sum: 1 } } }]),
    School.find({ isDeleted: false }).sort({ createdAt: -1 }).limit(6).populate('planId', 'name').lean(),
    School.find({ isDeleted: false, planExpiry: { $gte: now, $lte: in30Days } })
      .sort({ planExpiry: 1 })
      .limit(5)
      .lean(),
    Plan.countDocuments({ isDeleted: false }),
  ]);

  const revenue = revenueRows[0]?.total ?? 0;
  const growthMap = new Map(schoolGrowth.map((r) => [r._id as string, r.count as number]));
  const studentMap = new Map(studentGrowth.map((r) => [r._id as string, r.count as number]));
  const revenueMap = new Map(revenueByMonth.map((r) => [r._id as string, r.amount as number]));

  const growthData = months.map((key) => ({
    month: monthShortLabel(key),
    schools: growthMap.get(key) ?? 0,
    students: studentMap.get(key) ?? 0,
  }));

  const revenueData = months.map((key) => ({
    month: monthShortLabel(key),
    revenue: revenueMap.get(key) ?? 0,
  }));

  const statusData = planGroups.map((g) => ({
    name: String(g._id ?? 'unknown').replace(/^\w/, (c: string) => c.toUpperCase()),
    value: g.count as number,
    color:
      g._id === 'active' ? '#10b981' : g._id === 'trial' ? '#3b82f6' : g._id === 'suspended' ? '#ef4444' : '#94a3b8',
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Platform overview</h1>
          <p className="text-sm text-muted-foreground">
            Welcome back, {user.name.split(' ')[0]}. Here is how the platform is performing.
          </p>
        </div>
        <Button asChild>
          <Link href="/superadmin/schools">
            <Building2 className="h-4 w-4" /> Manage schools
          </Link>
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total schools"
          value={totalSchools}
          hint={`${activeSchools} active · ${totalSchools - activeSchools} inactive`}
          icon={Building2}
          tone="primary"
        />
        <StatCard title="Students on platform" value={totalStudents} hint="Active student records" icon={Users} tone="emerald" />
        <StatCard title="Teachers on platform" value={totalTeachers} hint="Active teaching staff" icon={GraduationCap} tone="violet" />
        <StatCard
          title="Subscription revenue"
          value={formatCurrency(revenue)}
          hint={`${planCount} plans configured`}
          icon={CreditCard}
          tone="amber"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Platform growth</CardTitle>
            <CardDescription>New schools and students over the last six months</CardDescription>
          </CardHeader>
          <CardContent>
            <TrendChart
              data={growthData}
              xKey="month"
              series={[
                { key: 'schools', name: 'Schools', color: '#8b5cf6' },
                { key: 'students', name: 'Students', color: '#3b82f6' },
              ]}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>School status</CardTitle>
            <CardDescription>Active vs trial vs suspended</CardDescription>
          </CardHeader>
          <CardContent>
            <DonutChart data={statusData} />
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Revenue collected</CardTitle>
            <CardDescription>Paid subscription invoices by month</CardDescription>
          </CardHeader>
          <CardContent>
            <BarsChart data={revenueData} xKey="month" series={[{ key: 'revenue', name: 'Revenue', color: '#10b981' }]} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Recent schools</CardTitle>
              <CardDescription>Latest institutes onboarded</CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/superadmin/schools">
                View all <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {recentSchools.length ? (
              recentSchools.map((school) => (
                <Link
                  key={String(school._id)}
                  href={`/superadmin/schools/${school._id}`}
                  className="flex items-center justify-between gap-3 rounded-lg border p-3 transition-colors hover:bg-accent"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{school.name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {school.type} · {school.email || 'no email'} ·{' '}
                      {(school.planId as unknown as { name?: string })?.name ?? 'No plan'}
                    </p>
                  </div>
                  <StatusBadge status={school.planStatus} />
                </Link>
              ))
            ) : (
              <p className="py-6 text-center text-sm text-muted-foreground">No schools yet</p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <div>
            <CardTitle>Subscriptions expiring soon</CardTitle>
            <CardDescription>Schools whose plan expires within 30 days</CardDescription>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href="/superadmin/subscriptions">
              <CalendarClock className="h-4 w-4" /> Subscriptions
            </Link>
          </Button>
        </CardHeader>
        <CardContent>
          {expiringSchools.length ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {expiringSchools.map((school) => (
                <div key={String(school._id)} className="rounded-lg border p-3">
                  <p className="truncate text-sm font-medium">{school.name}</p>
                  <p className="text-xs text-muted-foreground">Expires {formatDate(school.planExpiry)}</p>
                  <div className="mt-2 flex items-center justify-between">
                    <StatusBadge status={school.planStatus} />
                    <Link href={`/superadmin/schools/${school._id}`} className="text-xs text-primary hover:underline">
                      Manage
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="py-6 text-center text-sm text-muted-foreground">No subscriptions expiring in the next 30 days.</p>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { href: '/superadmin/schools', icon: Building2, title: 'Schools & institutes', text: 'Onboard, suspend, impersonate' },
          { href: '/superadmin/plans', icon: Layers, title: 'Subscription plans', text: 'Limits, pricing, features' },
          { href: '/superadmin/audit-logs', icon: TrendingUp, title: 'Audit trail', text: 'Every privileged action' },
        ].map((item) => (
          <Link key={item.href} href={item.href} className="rounded-xl border bg-card p-4 transition-colors hover:bg-accent">
            <item.icon className="h-5 w-5 text-primary" />
            <p className="mt-3 text-sm font-semibold">{item.title}</p>
            <p className="text-xs text-muted-foreground">{item.text}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
