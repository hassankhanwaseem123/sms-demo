import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  CalendarCheck,
  CalendarDays,
  ClipboardList,
  FileText,
  Library,
  Wallet,
} from 'lucide-react';
import { requireRole } from '@/lib/session';
import { connectDB } from '@/lib/db';
import {
  Attendance,
  BookIssue,
  Class,
  Event,
  Exam,
  FeePayment,
  FeeVoucher,
  Homework,
  Mark,
  Notice,
  Section,
  Student,
  Submission,
  Subject,
  Timetable,
} from '@/models';
import { StatCard } from '@/components/stat-card';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { formatCurrency, formatDate, percent } from '@/lib/utils';
import { gradeFor } from '@/lib/grades';

export const metadata = { title: 'Student dashboard' };

export default async function StudentDashboard() {
  const user = await requireRole(['student', 'parent']);
  await connectDB();
  if (!user.schoolId || !user.studentId) {
    return <p className="text-sm text-muted-foreground">Your student profile is not linked. Contact the school admin.</p>;
  }

  const now = new Date();
  const monthAgo = new Date(now.getTime() - 30 * 86400000);
  const todayName = new Date().toLocaleDateString('en-US', { weekday: 'long' });

  const student = await Student.findOne({ _id: user.studentId, schoolId: user.schoolId, isDeleted: false }).lean();

  const [attendanceDocs, vouchers, payments, homework, libraryIssues, notices, events, timetable] =
    await Promise.all([
      Attendance.find({ schoolId: user.schoolId, date: { $gte: monthAgo }, isDeleted: false }).lean(),
      FeeVoucher.find({ schoolId: user.schoolId, studentId: user.studentId, isDeleted: false })
        .sort({ dueDate: -1 })
        .limit(12)
        .lean(),
      FeePayment.find({ schoolId: user.schoolId, studentId: user.studentId, isDeleted: false })
        .sort({ paidAt: -1 })
        .limit(3)
        .lean(),
      Homework.find({
        schoolId: user.schoolId,
        classId: student?.classId,
        dueDate: { $gte: now },
        status: 'open',
        isDeleted: false,
        $or: [{ sectionId: null }, { sectionId: student?.sectionId }],
      })
        .sort({ dueDate: 1 })
        .limit(6)
        .lean(),
      BookIssue.find({ schoolId: user.schoolId, studentId: user.studentId, status: 'issued', isDeleted: false })
        .populate('bookId', 'title author')
        .limit(5)
        .lean(),
      Notice.find({
        schoolId: user.schoolId,
        isDeleted: false,
        audience: { $in: ['all', 'students', 'parents'] },
      })
        .sort({ publishedAt: -1 })
        .limit(4)
        .lean(),
      Event.find({ schoolId: user.schoolId, isDeleted: false, startDate: { $gte: now } }).sort({ startDate: 1 }).limit(4).lean(),
      Timetable.findOne({ schoolId: user.schoolId, sectionId: student?.sectionId, day: todayName, isDeleted: false })
        .populate('periods.subjectId', 'name')
        .populate('periods.teacherId', 'firstName lastName')
        .lean(),
    ]);

  if (!student) return <p className="text-sm text-muted-foreground">Student record not found.</p>;

  const [cls, section] = await Promise.all([
    Class.findById(student.classId).lean(),
    student.sectionId ? Section.findById(student.sectionId).lean() : null,
  ]);

  const submissions = homework.length
    ? await Submission.find({
        schoolId: user.schoolId,
        studentId: user.studentId,
        homeworkId: { $in: homework.map((h) => h._id) },
      }).lean()
    : [];
  const submissionMap = new Map(submissions.map((s) => [String(s.homeworkId), s]));

  const exam = await Exam.findOne({
    schoolId: user.schoolId,
    status: 'published',
    isDeleted: false,
    $or: [{ classIds: student.classId }, { classIds: { $size: 0 } }],
  })
    .sort({ startDate: -1 })
    .lean();

  let latestResult: { percentage: number; grade: string; obtained: number; total: number; examName: string } | null = null;
  let subjectMarks: { subject: string; obtained: number; total: number; grade: string }[] = [];
  if (exam) {
    const marks = await Mark.find({
      schoolId: user.schoolId,
      examId: exam._id,
      studentId: user.studentId,
      isDeleted: false,
    }).lean();
    const subjects = await Subject.find({ _id: { $in: marks.map((m) => m.subjectId) } }).lean();
    const subjectNames = new Map(subjects.map((s) => [String(s._id), s.name]));
    subjectMarks = marks.map((m) => {
      const pct = m.total > 0 ? (m.obtained / m.total) * 100 : 0;
      return {
        subject: subjectNames.get(String(m.subjectId)) ?? 'Subject',
        obtained: m.obtained,
        total: m.total,
        grade: gradeFor(pct).grade,
      };
    });
    const obtained = subjectMarks.reduce((s, m) => s + m.obtained, 0);
    const total = subjectMarks.reduce((s, m) => s + m.total, 0);
    const percentage = total > 0 ? Math.round((obtained / total) * 10000) / 100 : 0;
    latestResult = { percentage, grade: gradeFor(percentage).grade, obtained, total, examName: exam.name };
  }

  let present = 0;
  let marked = 0;
  for (const doc of attendanceDocs) {
    const record = (doc.records ?? []).find((r) => String(r.studentId) === user.studentId);
    if (record) {
      marked += 1;
      if (record.status === 'present' || record.status === 'late') present += 1;
    }
  }
  const attendancePercent = percent(present, marked);

  const dues = vouchers
    .filter((v) => v.status === 'unpaid' || v.status === 'partial')
    .reduce((sum, v) => sum + Math.max(0, (v.total ?? 0) - (v.paidAmount ?? 0)), 0);
  const nextDue = vouchers.find((v) => v.status === 'unpaid' || v.status === 'partial');

  const periods = (timetable?.periods ?? []).map((p) => ({
    period: p.period,
    startTime: p.startTime,
    endTime: p.endTime,
    subject: (p.subjectId as unknown as { name?: string })?.name ?? 'Subject',
    teacher:
      `${(p.teacherId as unknown as { firstName?: string; lastName?: string })?.firstName ?? ''} ${
        (p.teacherId as unknown as { lastName?: string })?.lastName ?? ''
      }`.trim() || '—',
    room: p.room,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {user.role === 'parent' ? 'Parent dashboard' : 'Welcome'}, {student.firstName}
          </h1>
          <p className="text-sm text-muted-foreground">
            {cls?.name ?? 'Class'} {section ? `· Section ${section.name}` : ''} · Roll {student.rollNo || '—'} ·{' '}
            {student.admissionNo}
          </p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/student/attendance">
              <CalendarCheck className="h-4 w-4" /> Attendance
            </Link>
          </Button>
          <Button asChild size="sm">
            <Link href="/student/fees">
              <Wallet className="h-4 w-4" /> Fee vouchers
            </Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Attendance (30 days)"
          value={`${attendancePercent}%`}
          hint={`${present}/${marked} days present`}
          icon={CalendarCheck}
          tone="emerald"
        />
        <StatCard
          title="Pending homework"
          value={homework.filter((h) => !submissionMap.has(String(h._id))).length}
          hint={`${homework.length} assigned recently`}
          icon={FileText}
          tone="amber"
        />
        <StatCard
          title="Latest result"
          value={latestResult ? `${latestResult.percentage}%` : '—'}
          hint={latestResult ? `${latestResult.examName} · Grade ${latestResult.grade}` : 'No published results'}
          icon={ClipboardList}
          tone="primary"
        />
        <StatCard
          title="Fee dues"
          value={formatCurrency(dues)}
          hint={nextDue ? `Next due ${formatDate(nextDue.dueDate)}` : 'All clear'}
          icon={Wallet}
          tone="rose"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Today's timetable</CardTitle>
              <CardDescription>{todayName}</CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/student/timetable">
                Full week <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {periods.length ? (
              <div className="grid gap-2 sm:grid-cols-2">
                {periods.map((period) => (
                  <div key={period.period} className="rounded-lg border p-3">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium">{period.subject}</p>
                      <Badge variant="outline">P{period.period}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {period.teacher} · {period.startTime}–{period.endTime}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="py-10 text-center text-sm text-muted-foreground">No classes scheduled today.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Upcoming homework</CardTitle>
            <CardDescription>Submit before the due date</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {homework.length ? (
              homework.map((item) => {
                const submission = submissionMap.get(String(item._id));
                return (
                  <Link key={String(item._id)} href="/student/homework" className="block rounded-lg border p-3 hover:bg-accent">
                    <div className="flex items-center justify-between gap-2">
                      <p className="line-clamp-1 text-sm font-medium">{item.title}</p>
                      <StatusBadge status={submission ? submission.status : 'pending'} />
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">Due {formatDate(item.dueDate)}</p>
                  </Link>
                );
              })
            ) : (
              <p className="py-4 text-center text-sm text-muted-foreground">No homework pending</p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Latest result</CardTitle>
              <CardDescription>{latestResult?.examName ?? 'No published exam'}</CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/student/exams">Details</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {subjectMarks.length ? (
              <div className="space-y-2">
                {subjectMarks.map((mark) => (
                  <div key={mark.subject} className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm">
                    <span>{mark.subject}</span>
                    <span className="text-muted-foreground">
                      {mark.obtained}/{mark.total} · <strong className="text-foreground">{mark.grade}</strong>
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="py-6 text-center text-sm text-muted-foreground">No results published yet</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Fee history</CardTitle>
            <CardDescription>Recent vouchers & payments</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {vouchers.slice(0, 4).map((voucher) => (
              <div key={String(voucher._id)} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                <div>
                  <p className="font-medium">{voucher.periodLabel}</p>
                  <p className="text-xs text-muted-foreground">Due {formatDate(voucher.dueDate)}</p>
                </div>
                <div className="text-right">
                  <p className="font-medium">{formatCurrency(voucher.total)}</p>
                  <StatusBadge status={voucher.status} />
                </div>
              </div>
            ))}
            {payments.length ? (
              <p className="pt-1 text-xs text-muted-foreground">
                Last payment {formatCurrency(payments[0].amount)} on {formatDate(payments[0].paidAt)}
              </p>
            ) : null}
            {!vouchers.length ? <p className="py-4 text-center text-sm text-muted-foreground">No vouchers yet</p> : null}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Notices</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {notices.length ? (
                notices.map((notice) => (
                  <Link key={String(notice._id)} href="/student/notices" className="block rounded-lg border p-3 hover:bg-accent">
                    <p className="line-clamp-1 text-sm font-medium">{notice.title}</p>
                    <p className="text-[10px] text-muted-foreground">{formatDate(notice.publishedAt)}</p>
                  </Link>
                ))
              ) : (
                <p className="py-4 text-center text-sm text-muted-foreground">No notices</p>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>Library</CardTitle>
              <Button asChild variant="ghost" size="sm">
                <Link href="/student/library">
                  <Library className="h-4 w-4" />
                </Link>
              </Button>
            </CardHeader>
            <CardContent className="space-y-2">
              {libraryIssues.length ? (
                libraryIssues.map((issue) => (
                  <div key={String(issue._id)} className="rounded-lg border p-2 text-xs">
                    <p className="line-clamp-1 font-medium">{(issue.bookId as unknown as { title?: string })?.title}</p>
                    <p className="text-muted-foreground">Due {formatDate(issue.dueDate)}</p>
                  </div>
                ))
              ) : (
                <p className="py-3 text-center text-sm text-muted-foreground">No books issued</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { href: '/student/exams', icon: ClipboardList, label: 'Exams & results' },
          { href: '/student/materials', icon: BookOpen, label: 'Study material' },
          { href: '/student/leave', icon: CalendarDays, label: 'Apply for leave' },
          { href: '/student/events', icon: CalendarDays, label: 'School events' },
        ].map((item) => (
          <Link key={item.href} href={item.href} className="flex items-center gap-3 rounded-xl border bg-card p-4 hover:bg-accent">
            <item.icon className="h-5 w-5 text-primary" />
            <span className="text-sm font-medium">{item.label}</span>
          </Link>
        ))}
      </div>

      {events.length ? (
        <Card>
          <CardHeader>
            <CardTitle>Upcoming events</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {events.map((event) => (
              <div key={String(event._id)} className="rounded-lg border p-3">
                <p className="text-sm font-medium">{event.title}</p>
                <p className="text-xs text-muted-foreground">{formatDate(event.startDate)}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
