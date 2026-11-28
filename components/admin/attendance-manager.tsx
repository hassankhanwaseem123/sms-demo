'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { CalendarCheck, Save, Users } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/states';
import { getAttendanceForDate, getClassRoster, saveAttendance, saveTeacherAttendance } from '@/actions/attendance';
import { cn } from '@/lib/utils';

interface Option {
  value: string;
  label: string;
}

interface RosterStudent {
  _id: string;
  name: string;
  rollNo: string;
  admissionNo: string;
}

const STATUSES = ['present', 'absent', 'late', 'leave'] as const;
type Status = (typeof STATUSES)[number];

const statusTone: Record<Status, string> = {
  present: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
  absent: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300',
  late: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
  leave: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
};

export function AttendanceManager({
  classes,
  sections,
  teachers,
}: {
  classes: Option[];
  sections: (Option & { classId: string })[];
  teachers: Option[];
}) {
  return (
    <Tabs defaultValue="students">
      <TabsList>
        <TabsTrigger value="students">Student attendance</TabsTrigger>
        <TabsTrigger value="teachers">Teacher attendance</TabsTrigger>
      </TabsList>
      <TabsContent value="students" className="mt-4">
        <StudentAttendance classes={classes} sections={sections} />
      </TabsContent>
      <TabsContent value="teachers" className="mt-4">
        <TeacherAttendance teachers={teachers} />
      </TabsContent>
    </Tabs>
  );
}

function StudentAttendance({ classes, sections }: { classes: Option[]; sections: (Option & { classId: string })[] }) {
  const router = useRouter();
  const [classId, setClassId] = React.useState('');
  const [sectionId, setSectionId] = React.useState('');
  const [date, setDate] = React.useState(new Date().toISOString().slice(0, 10));
  const [roster, setRoster] = React.useState<RosterStudent[]>([]);
  const [marks, setMarks] = React.useState<Record<string, { status: Status; remarks: string }>>({});
  const [loading, setLoading] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  const filteredSections = sections.filter((s) => s.classId === classId);

  const load = React.useCallback(async () => {
    if (!classId || !sectionId) return;
    setLoading(true);
    try {
      const [data, existing] = await Promise.all([
        getClassRoster(classId, sectionId),
        getAttendanceForDate(classId, sectionId, date),
      ]);
      setRoster(data.students ?? []);
      const map: Record<string, { status: Status; remarks: string }> = {};
      for (const student of data.students ?? []) {
        const record = (existing?.records ?? []).find((r: { studentId: string }) => r.studentId === student._id);
        map[student._id] = { status: (record?.status as Status) ?? 'present', remarks: record?.remarks ?? '' };
      }
      setMarks(map);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not load roster');
    } finally {
      setLoading(false);
    }
  }, [classId, sectionId, date]);

  React.useEffect(() => {
    if (classId && sectionId) void load();
  }, [classId, sectionId, date, load]);

  const save = async () => {
    if (!roster.length) return toast.error('No students to mark');
    setSaving(true);
    const fd = new FormData();
    fd.append('classId', classId);
    fd.append('sectionId', sectionId);
    fd.append('date', date);
    fd.append(
      'records',
      JSON.stringify(roster.map((s) => ({ studentId: s._id, status: marks[s._id]?.status ?? 'present', remarks: marks[s._id]?.remarks ?? '' })))
    );
    const result = await saveAttendance(fd);
    setSaving(false);
    if (result.ok) {
      toast.success(result.message);
      router.refresh();
    } else toast.error(result.message);
  };

  const setAll = (status: Status) => {
    const next: Record<string, { status: Status; remarks: string }> = {};
    for (const student of roster) next[student._id] = { status, remarks: marks[student._id]?.remarks ?? '' };
    setMarks(next);
  };

  const counts = STATUSES.map((status) => ({
    status,
    count: roster.filter((s) => (marks[s._id]?.status ?? 'present') === status).length,
  }));

  return (
    <Card>
      <CardHeader>
        <CardTitle>Mark student attendance</CardTitle>
        <CardDescription>Select a class, section and date. Attendance is saved per section.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-4">
          <div className="space-y-1.5">
            <Label>Class</Label>
            <Select
              value={classId}
              onChange={(e) => {
                setClassId(e.target.value);
                setSectionId('');
                setRoster([]);
              }}
            >
              <option value="">Select class…</option>
              {classes.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Section</Label>
            <Select value={sectionId} onChange={(e) => setSectionId(e.target.value)} disabled={!classId}>
              <option value="">Select section…</option>
              {filteredSections.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Date</Label>
            <Input type="date" value={date} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="flex items-end">
            <Button className="w-full" onClick={save} loading={saving} disabled={!roster.length}>
              <Save className="h-4 w-4" /> Save
            </Button>
          </div>
        </div>

        {loading ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Loading roster…</p>
        ) : roster.length ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-muted-foreground">Quick mark:</span>
              {STATUSES.map((status) => (
                <Button key={status} size="sm" variant="outline" onClick={() => setAll(status)}>
                  All {status}
                </Button>
              ))}
              <div className="ml-auto flex flex-wrap gap-1.5">
                {counts.map((c) => (
                  <Badge key={c.status} variant="muted">
                    {c.status}: {c.count}
                  </Badge>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              {roster.map((student) => {
                const mark = marks[student._id] ?? { status: 'present' as Status, remarks: '' };
                return (
                  <div key={student._id} className="flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-center">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{student.name}</p>
                      <p className="text-xs text-muted-foreground">
                        Roll {student.rollNo || '—'} · {student.admissionNo}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {STATUSES.map((status) => (
                        <button
                          key={status}
                          type="button"
                          onClick={() => setMarks((prev) => ({ ...prev, [student._id]: { ...mark, status } }))}
                          className={cn(
                            'rounded-md px-2.5 py-1 text-xs font-medium capitalize transition-colors',
                            mark.status === status ? statusTone[status] : 'bg-muted text-muted-foreground hover:bg-accent'
                          )}
                        >
                          {status}
                        </button>
                      ))}
                    </div>
                    <Input
                      className="h-8 sm:w-52"
                      placeholder="Remarks"
                      value={mark.remarks}
                      onChange={(e) =>
                        setMarks((prev) => ({ ...prev, [student._id]: { ...mark, remarks: e.target.value } }))
                      }
                    />
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <EmptyState
            icon={Users}
            title={classId && sectionId ? 'No active students in this section' : 'Select a class and section'}
            description="Pick a class and section to load the student roster."
          />
        )}
      </CardContent>
    </Card>
  );
}

function TeacherAttendance({ teachers }: { teachers: Option[] }) {
  const router = useRouter();
  const [date, setDate] = React.useState(new Date().toISOString().slice(0, 10));
  const [marks, setMarks] = React.useState<Record<string, Status>>({});
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    setMarks((prev) => {
      const next = { ...prev };
      for (const teacher of teachers) if (!next[teacher.value]) next[teacher.value] = 'present';
      return next;
    });
  }, [teachers]);

  const save = async () => {
    setSaving(true);
    const fd = new FormData();
    fd.append('date', date);
    fd.append(
      'records',
      JSON.stringify(teachers.map((t) => ({ teacherId: t.value, status: marks[t.value] ?? 'present', remarks: '' })))
    );
    const result = await saveTeacherAttendance(fd);
    setSaving(false);
    if (result.ok) {
      toast.success(result.message);
      router.refresh();
    } else toast.error(result.message);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Teacher attendance</CardTitle>
        <CardDescription>Daily staff attendance register.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1.5">
            <Label>Date</Label>
            <Input type="date" value={date} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setDate(e.target.value)} />
          </div>
          <Button onClick={save} loading={saving}>
            <Save className="h-4 w-4" /> Save attendance
          </Button>
        </div>

        {teachers.length ? (
          <div className="space-y-2">
            {teachers.map((teacher) => {
              const status = marks[teacher.value] ?? 'present';
              return (
                <div key={teacher.value} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3">
                  <p className="text-sm font-medium">{teacher.label}</p>
                  <div className="flex gap-1">
                    {STATUSES.map((option) => (
                      <button
                        key={option}
                        type="button"
                        onClick={() => setMarks((prev) => ({ ...prev, [teacher.value]: option }))}
                        className={cn(
                          'rounded-md px-2.5 py-1 text-xs font-medium capitalize transition-colors',
                          status === option ? statusTone[option] : 'bg-muted text-muted-foreground hover:bg-accent'
                        )}
                      >
                        {option}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <EmptyState icon={CalendarCheck} title="No teachers found" description="Add teachers before marking their attendance." />
        )}
      </CardContent>
    </Card>
  );
}
