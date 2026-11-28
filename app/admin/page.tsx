import Link from 'next/link';
import { Types } from 'mongoose';
import {
  ArrowRight,
  CalendarCheck,
  CalendarDays,
  CreditCard,
  GraduationCap,
  Users,
  Wallet,
} from 'lucide-react';
import { requireRole } from '@/lib/session';
import { connectDB } from '@/lib/db';
import {
  Attendance,
  Class,
  Event,
  FeePayment,
  FeeVoucher,
  School,
  Student,
  Teacher,
  Notice,
} from '@/models';
import { StatCard } from '@/components/stat-card';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { BarsChart, DonutChart, TrendChart } from '@/components/charts';
import { formatCurrency, formatDate, percent } from '@/lib/utils';
import { monthKeys, monthShortLabel, startOfMonth } from '@/lib/serialize';

export const metadata = { title: 'Dashboard' };

export default async function AdminDashboard() {
  const user = await requireRole(['admin', 'accountant', 'receptionist']);
  await connectDB();
  if (!user.schoolId) return null;
  const schoolId = user.schoolId;
  const schoolObjectId = new Types.ObjectId(schoolId);

  const now = new Date();
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const monthStart = startOfMonth(now);
  const weekAgo = new Date(now.getTime() - 7 * 86400000);
  const months = monthKeys(6);
  const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);

  const [
    studentCount,
    teacherCount,
    classCount,
    todayAttendance,
    collectedRows,
    duesRows,
    upcomingEvents,
    recentStudents,
    feeByMonth,
    attendanceRows,
    studentsByClass,
    school,
    notices,
  ] = await Promise.all([
    Student.countDocuments({ schoolId, isDeleted: false, status: 'active' }),
    Teacher.countDocuments({ schoolId, isDeleted: false, status: 'active' }),
    Class.countDocuments({ schoolId, isDeleted: false }),
    Attendance.findOne({ schoolId, date: today, isDeleted: false }).lean(),
    FeePayment.aggregate([
      { $match: { schoolId: schoolObjectId, isDeleted: false, paidAt: { $gte: monthStart } } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
    FeeVoucher.aggregate([
      { $match: { schoolId: schoolObjectId, isDeleted: false, status: { $in: ['unpaid', 'partial'] } } },
      { $group: { _id: null, total: { $sum: { $subtract: ['$total', '$paidAmount'] } } } },
    ]),
    Event.find({ schoolId, isDeleted: false, startDate: { $gte: now } }).sort({ startDate: 1 }).limit(5).lean(),
    Student.find({ schoolId, isDeleted: false }).sort({ createdAt: -1 }).limit(5).lean(),
    FeePayment.aggregate([
      { $match: { schoolId: schoolObjectId, isDeleted: false, paidAt: { $gte: sixMonthsAgo } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$paidAt' } },
          amount: { $sum: '$amount' },
        },
      },
    ]),
    Attendance.find({ schoolId, isDeleted: false, date: { $gte: weekAgo } }).lean(),
    Student.aggregate([
      { $match: { schoolId: schoolObjectId, isDeleted: false, status: 'active' } },
      { $group: { _id: '$classId', count: { $sum: 1 } } },
    ]),
    School.findById(schoolId).lean(),
    Notice.find({ schoolId, isDeleted: false, isPlatform: false }).sort({ publishedAt: -1 }).limit(4).lean(),
  ]);

  const classes = await Class.find({ schoolId, isDeleted: false }).select('name').lean();
  const classNames = new Map(classes.map((c) => [String(c._id), c.name]));

  const collected = collectedRows[0]?.total ?? 0;
  const dues = duesRows[0]?.total ?? 0;

  const todayRecords = todayAttendance?.records ?? [];
  const attendancePercent = percent(
    todayRecords.filter((r) => r.status === 'present' || r.status === 'late').length,
    todayRecords.length
  );

  const feeMap = new Map(feeByMonth.map((r) => [r._id as string, r.amount as number]));
  const feeData = months.map((key) => ({ month: monthShortLabel(key), collected: feeMap.get(key) ?? 0 }));

  const attendanceByDay = new Map<string, { present: number; total: number }>();
  for (const record of attendanceRows) {
    const key = new Date(record.date).toISOString().slice(0, 10);
    const current = attendanceByDay.get(key) ?? { present: 0, total: 0 };
    for (const entry of record.records ?? []) {
      current.total += 1;
      if (entry.status === 'present' || entry.status === 'late') current.present += 1;
    }
    attendanceByDay.set(key, current);
  }
  const attendanceData = Array.from({ length: 7 }).map((_, index) => {
    const d = new Date(now.getTime() - (6 - index) * 86400000);
    const key = d.toISOString().slice(0, 10);
    const row = attendanceByDay.get(key);
    return {
      day: d.toLocaleDateString('en-GB', { weekday: 'short' }),
      attendance: row ? percent(row.present, row.total) : 0,
    };
  });

  const classData = studentsByClass
    .map((row) => ({ name: classNames.get(String(row._id)) ?? 'Unassigned', students: row.count as number }))
    .sort((a, b) => b.students - a.students)
    .slice(0, 8);

  const feeStatusData = [
    { name: 'Collected', value: Math.round(collected), color: '#10b981' },
    { name: 'Outstanding', value: Math.round(dues), color: '#f59e0b' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{school?.name ?? 'School'} dashboard</h1>
          <p className="text-sm text-muted-foreground">
            Session {school?.settings?.sessionLabel || 'current'} · {school?.planStatus ?? 'trial'} plan
          </p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/admin/students">
              <Users className="h-4 w-4" /> Students
            </Link>
          </Button>
          <Button asChild size="sm">
            <Link href="/admin/fees">
              <Wallet className="h-4 w-4" /> Collect fee
            </Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard title="Active students" value={studentCount} hint={`${classCount} classes configured`} icon={Users} tone="primary" />
        <StatCard title="Teachers" value={teacherCount} hint="Active teaching staff" icon={GraduationCap} tone="violet" />
        <StatCard
          title="Today's attendance"
          value={`${attendancePercent}%`}
          hint={todayRecords.length ? `${todayRecords.length} students marked` : 'Not marked yet'}
          icon={CalendarCheck}
          tone="emerald"
        />
        <StatCard title="Fee collected this month" value={formatCurrency(collected)} hint="Cash, bank & online" icon={Wallet} tone="sky" />
        <StatCard title="Pending dues" value={formatCurrency(dues)} hint="Across all open vouchers" icon={CreditCard} tone="amber" />
        <StatCard
          title="Upcoming events"
          value={upcomingEvents.length}
          hint={upcomingEvents[0] ? `${upcomingEvents[0].title} · ${formatDate(upcomingEvents[0].startDate)}` : 'Nothing scheduled'}
          icon={CalendarDays}
          tone="rose"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Fee collection</CardTitle>
            <CardDescription>Collected amount over the last six months</CardDescription>
          </CardHeader>
          <CardContent>
            <TrendChart data={feeData} xKey="month" series={[{ key: 'collected', name: 'Collected', color: '#3b82f6' }]} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Fee status</CardTitle>
            <CardDescription>Collected vs outstanding</CardDescription>
          </CardHeader>
          <CardContent>
            <DonutChart data={feeStatusData} />
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Attendance trend</CardTitle>
            <CardDescription>Daily attendance percentage for the last 7 days</CardDescription>
          </CardHeader>
          <CardContent>
            <TrendChart
              data={attendanceData}
              xKey="day"
              type="line"
              series={[{ key: 'attendance', name: 'Attendance %', color: '#10b981' }]}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Students by class</CardTitle>
            <CardDescription>Current class strength</CardDescription>
          </CardHeader>
          <CardContent>
            <BarsChart data={classData} xKey="name" series={[{ key: 'students', name: 'Students', color: '#8b5cf6' }]} />
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Recent admissions</CardTitle>
              <CardDescription>Latest students added to the school</CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/admin/students">
                All students <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-2">
            {recentStudents.length ? (
              recentStudents.map((student) => (
                <Link
                  key={String(student._id)}
                  href={`/admin/students/${student._id}`}
                  className="flex items-center justify-between gap-3 rounded-lg border p-3 transition-colors hover:bg-accent"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">
                      {student.firstName} {student.lastName}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {student.admissionNo} · {classNames.get(String(student.classId)) ?? 'No class'}
                    </p>
                  </div>
                  <StatusBadge status={student.status} />
                </Link>
              ))
            ) : (
              <p className="py-6 text-center text-sm text-muted-foreground">No students yet. Add your first admission.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Upcoming events</CardTitle>
            <CardDescription>School calendar</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {upcomingEvents.length ? (
              upcomingEvents.map((event) => (
                <div key={String(event._id)} className="rounded-lg border p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-medium">{event.title}</p>
                    <Badge variant="outline">{event.type}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {formatDate(event.startDate)} {event.location ? `· ${event.location}` : ''}
                  </p>
                </div>
              ))
            ) : (
              <p className="py-6 text-center text-sm text-muted-foreground">No upcoming events</p>
            )}
            <Button asChild variant="outline" size="sm" className="w-full">
              <Link href="/admin/communication">Manage calendar</Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      {notices.length ? (
        <Card>
          <CardHeader>
            <CardTitle>Latest notices</CardTitle>
            <CardDescription>Published to your school</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            {notices.map((notice) => (
              <div key={String(notice._id)} className="rounded-lg border p-3">
                <p className="text-sm font-medium">{notice.title}</p>
                <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{notice.body}</p>
                <p className="mt-2 text-[11px] text-muted-foreground">{formatDate(notice.publishedAt)}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
