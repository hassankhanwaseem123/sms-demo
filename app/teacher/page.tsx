import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  CalendarCheck,
  CalendarDays,
  ClipboardList,
  FileText,
  Users,
  Wallet,
} from 'lucide-react';
import { requireRole } from '@/lib/session';
import { connectDB } from '@/lib/db';
import {
  Event,
  Homework,
  LeaveRequest,
  Notice,
  Salary,
  Student,
  Submission,
  Teacher,
  TeacherAttendance,
  Timetable,
} from '@/models';
import { StatCard } from '@/components/stat-card';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { formatCurrency, formatDate, percent } from '@/lib/utils';

export const metadata = { title: 'Teacher dashboard' };

export default async function TeacherDashboard() {
  const user = await requireRole(['teacher']);
  await connectDB();
  if (!user.schoolId || !user.teacherId) {
    return <p className="text-sm text-muted-foreground">Your teacher profile is not linked. Contact the school admin.</p>;
  }

  const todayName = new Date().toLocaleDateString('en-US', { weekday: 'long' });
  const monthAgo = new Date(Date.now() - 30 * 86400000);
  const now = new Date();

  const [teacher, timetables, openHomework, gradedHomework, salary, attendanceDocs, events, notices, leaves] =
    await Promise.all([
      Teacher.findOne({ _id: user.teacherId, schoolId: user.schoolId, isDeleted: false }).lean(),
      Timetable.find({ schoolId: user.schoolId, day: todayName, isDeleted: false })
        .populate('classId', 'name')
        .populate('sectionId', 'name')
        .populate('periods.subjectId', 'name')
        .populate('periods.teacherId', 'firstName lastName')
        .lean(),
      Homework.countDocuments({
        schoolId: user.schoolId,
        teacherId: user.teacherId,
        status: 'open',
        isDeleted: false,
      }),
      Submission.countDocuments({
        schoolId: user.schoolId,
        status: { $in: ['submitted', 'late'] },
        isDeleted: false,
      }),
      Salary.findOne({ schoolId: user.schoolId, staffId: user.teacherId, staffType: 'teacher' })
        .sort({ month: -1 })
        .lean(),
      TeacherAttendance.find({ schoolId: user.schoolId, date: { $gte: monthAgo } }).lean(),
      Event.find({ schoolId: user.schoolId, isDeleted: false, startDate: { $gte: now } }).sort({ startDate: 1 }).limit(4).lean(),
      Notice.find({ schoolId: user.schoolId, isDeleted: false, audience: { $in: ['all', 'teachers'] } })
        .sort({ publishedAt: -1 })
        .limit(4)
        .lean(),
      LeaveRequest.countDocuments({
        schoolId: user.schoolId,
        requesterId: user.teacherId,
        requesterType: 'teacher',
        status: 'pending',
      }),
    ]);

  const teacherHomeworkIds = await Homework.find({
    schoolId: user.schoolId,
    teacherId: user.teacherId,
    isDeleted: false,
  })
    .select('_id')
    .lean();
  const pendingGrading = teacherHomeworkIds.length
    ? await Submission.countDocuments({
        schoolId: user.schoolId,
        homeworkId: { $in: teacherHomeworkIds.map((h) => h._id) },
        status: { $in: ['submitted', 'late'] },
        isDeleted: false,
      })
    : 0;

  const myPeriods = timetables.flatMap((table) =>
    (table.periods ?? [])
      .filter((p) => String((p.teacherId as unknown as { _id?: string })?._id ?? p.teacherId) === user.teacherId)
      .map((p) => ({
        id: `${table._id}-${p.period}`,
        period: p.period,
        startTime: p.startTime,
        endTime: p.endTime,
        subject: (p.subjectId as unknown as { name?: string })?.name ?? 'Subject',
        className: (table.classId as unknown as { name?: string })?.name ?? '',
        sectionName: (table.sectionId as unknown as { name?: string })?.name ?? '',
        room: p.room,
      }))
      .sort((a, b) => a.period - b.period)
  );

  const assignedClasses = (teacher?.classes ?? []).length;
  let studentCount = 0;
  if (teacher?.classes?.length) {
    studentCount = await Student.countDocuments({
      schoolId: user.schoolId,
      classId: { $in: teacher.classes },
      isDeleted: false,
      status: 'active',
    });
  }

  let attendancePercent = 0;
  let marked = 0;
  for (const doc of attendanceDocs) {
    const record = (doc.records ?? []).find((r) => String(r.teacherId) === user.teacherId);
    if (record) {
      marked += 1;
      if (record.status === 'present' || record.status === 'late') attendancePercent += 1;
    }
  }
  attendancePercent = percent(attendancePercent, marked);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Good day, {teacher?.firstName ?? user.name.split(' ')[0]}</h1>
          <p className="text-sm text-muted-foreground">
            {todayName} · {myPeriods.length} class(es) today · {assignedClasses} assigned class(es)
          </p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/teacher/attendance">
              <CalendarCheck className="h-4 w-4" /> Mark attendance
            </Link>
          </Button>
          <Button asChild size="sm">
            <Link href="/teacher/homework">
              <FileText className="h-4 w-4" /> Post homework
            </Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard title="Today's classes" value={myPeriods.length} hint="Periods on your timetable" icon={CalendarDays} tone="primary" />
        <StatCard title="My students" value={studentCount} hint={`${assignedClasses} assigned classes`} icon={Users} tone="emerald" />
        <StatCard title="Open homework" value={openHomework} hint={`${pendingGrading} submission(s) to grade`} icon={ClipboardList} tone="amber" />
        <StatCard title="My attendance (30d)" value={`${attendancePercent}%`} hint={`${marked} marked day(s)`} icon={CalendarCheck} tone="sky" />
        <StatCard
          title="Latest salary"
          value={salary ? formatCurrency(salary.net) : '—'}
          hint={salary ? `${salary.month} · ${salary.status}` : 'Not generated yet'}
          icon={Wallet}
          tone="violet"
        />
        <StatCard title="Pending leaves" value={leaves} hint="Awaiting admin approval" icon={CalendarDays} tone="rose" />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Today's schedule</CardTitle>
              <CardDescription>{todayName}</CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/teacher/timetable">
                Full timetable <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {myPeriods.length ? (
              <div className="space-y-2">
                {myPeriods.map((period) => (
                  <div key={period.id} className="flex items-center gap-3 rounded-lg border p-3">
                    <div className="flex h-10 w-14 shrink-0 flex-col items-center justify-center rounded-md bg-primary/10 text-primary">
                      <span className="text-[10px] font-medium uppercase">Period</span>
                      <span className="text-sm font-bold">{period.period}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{period.subject}</p>
                      <p className="text-xs text-muted-foreground">
                        {period.className} {period.sectionName ? `· ${period.sectionName}` : ''} {period.room ? `· Room ${period.room}` : ''}
                      </p>
                    </div>
                    <Badge variant="outline">
                      {period.startTime} – {period.endTime}
                    </Badge>
                  </div>
                ))}
              </div>
            ) : (
              <p className="py-10 text-center text-sm text-muted-foreground">No classes scheduled for today.</p>
            )}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Notices</CardTitle>
              <CardDescription>For teachers</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {notices.length ? (
                notices.map((notice) => (
                  <Link key={String(notice._id)} href="/teacher/notices" className="block rounded-lg border p-3 hover:bg-accent">
                    <p className="line-clamp-1 text-sm font-medium">{notice.title}</p>
                    <p className="line-clamp-2 text-xs text-muted-foreground">{notice.body}</p>
                    <p className="mt-1 text-[10px] text-muted-foreground">{formatDate(notice.publishedAt)}</p>
                  </Link>
                ))
              ) : (
                <p className="py-4 text-center text-sm text-muted-foreground">No notices yet</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Upcoming events</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {events.length ? (
                events.map((event) => (
                  <div key={String(event._id)} className="rounded-lg border p-3">
                    <p className="text-sm font-medium">{event.title}</p>
                    <p className="text-xs text-muted-foreground">{formatDate(event.startDate)}</p>
                  </div>
                ))
              ) : (
                <p className="py-4 text-center text-sm text-muted-foreground">No upcoming events</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { href: '/teacher/attendance', icon: CalendarCheck, label: 'Attendance' },
          { href: '/teacher/marks', icon: ClipboardList, label: 'Marks entry' },
          { href: '/teacher/materials', icon: BookOpen, label: 'Study material' },
          { href: '/teacher/salary', icon: Wallet, label: 'Salary slips' },
        ].map((item) => (
          <Link key={item.href} href={item.href} className="flex items-center gap-3 rounded-xl border bg-card p-4 hover:bg-accent">
            <item.icon className="h-5 w-5 text-primary" />
            <span className="text-sm font-medium">{item.label}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
