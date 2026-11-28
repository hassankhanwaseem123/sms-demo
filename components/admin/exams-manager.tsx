'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Download, Save, Send } from 'lucide-react';
import type { ColumnDef } from '@tanstack/react-table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DataTable } from '@/components/data-table';
import { CrudManager, type CrudColumn, type CrudField } from '@/components/crud-manager';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { StatusBadge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/states';
import {
  createExam,
  updateExam,
  deleteExam,
  createExamSchedule,
  updateExamSchedule,
  deleteExamSchedule,
  createGradeScale,
  updateGradeScale,
  deleteGradeScale,
  publishExam,
  getMarksSheet,
  getExamResults,
  saveMarks,
} from '@/actions/exams';
import { downloadReportCard, downloadTablePdf } from '@/lib/pdf';
import { formatDate } from '@/lib/utils';
import { DEFAULT_GRADE_RANGES } from '@/lib/constants';

interface Option {
  value: string;
  label: string;
}

export interface ExamRow {
  _id: string;
  name: string;
  type: string;
  startDate: string;
  endDate: string;
  status: string;
  classLabels: string[];
  description: string;
}

export function ExamsManager({
  exams,
  schedules,
  grades,
  classes,
  sections,
  subjects,
  years,
  teachers,
  school,
}: {
  exams: ExamRow[];
  schedules: Record<string, any>[];
  grades: Record<string, any>[];
  classes: Option[];
  sections: (Option & { classId: string })[];
  subjects: Option[];
  years: Option[];
  teachers: Option[];
  school: Record<string, any>;
}) {
  return (
    <Tabs defaultValue="exams">
      <TabsList className="flex-wrap">
        <TabsTrigger value="exams">Exams ({exams.length})</TabsTrigger>
        <TabsTrigger value="marks">Marks entry</TabsTrigger>
        <TabsTrigger value="schedule">Schedule</TabsTrigger>
        <TabsTrigger value="grades">Grading scale</TabsTrigger>
      </TabsList>

      <TabsContent value="exams" className="mt-4">
        <ExamBoard exams={exams} classes={classes} subjects={subjects} years={years} school={school} />
      </TabsContent>

      <TabsContent value="marks" className="mt-4">
        <MarksEntry exams={exams} classes={classes} sections={sections} subjects={subjects} />
      </TabsContent>

      <TabsContent value="schedule" className="mt-4">
        <CrudManager
          entity="Exam schedule"
          rows={schedules}
          columns={scheduleColumns}
          fields={scheduleFields(exams, classes, subjects)}
          createAction={createExamSchedule}
          updateAction={updateExamSchedule}
          deleteAction={deleteExamSchedule}
          exportName="exam-schedule"
          createLabel="Add paper"
          emptyDescription="Add subject-wise papers with dates, times and marks."
        />
      </TabsContent>

      <TabsContent value="grades" className="mt-4">
        <CrudManager
          entity="Grading scales"
          rows={grades}
          columns={gradeColumns}
          fields={gradeFields}
          createAction={createGradeScale}
          updateAction={updateGradeScale}
          deleteAction={deleteGradeScale}
          exportName="grading-scales"
          createLabel="Add scale"
          emptyDescription="Create a grading scale. The default scale is used for report cards."
        />
      </TabsContent>
    </Tabs>
  );
}

const scheduleColumns: CrudColumn[] = [
  { key: 'examName', header: 'Exam' },
  { key: 'className', header: 'Class', subKey: 'subjectName' },
  { key: 'date', header: 'Date', type: 'date' },
  { key: 'startTime', header: 'Start' },
  { key: 'endTime', header: 'End' },
  { key: 'totalMarks', header: 'Total', type: 'number' },
  { key: 'room', header: 'Room' },
];

function scheduleFields(exams: ExamRow[], classes: Option[], subjects: Option[]): CrudField[] {
  return [
    { name: 'examId', label: 'Exam', type: 'select', required: true, options: exams.map((e) => ({ value: e._id, label: e.name })) },
    { name: 'classId', label: 'Class', type: 'select', required: true, options: classes },
    { name: 'subjectId', label: 'Subject', type: 'select', required: true, options: subjects },
    { name: 'date', label: 'Date', type: 'date', required: true },
    { name: 'startTime', label: 'Start time', placeholder: '09:00' },
    { name: 'endTime', label: 'End time', placeholder: '11:00' },
    { name: 'totalMarks', label: 'Total marks', type: 'number', min: 1, defaultValue: 100 },
    { name: 'passMarks', label: 'Pass marks', type: 'number', min: 0, defaultValue: 40 },
    { name: 'room', label: 'Room' },
  ];
}

const gradeColumns: CrudColumn[] = [
  { key: 'name', header: 'Scale' },
  { key: 'rangesLabel', header: 'Ranges', type: 'array' },
  { key: 'isDefault', header: 'Default', type: 'boolean' },
];

const gradeFields: CrudField[] = [
  { name: 'name', label: 'Scale name', required: true, placeholder: 'Standard grading' },
  { name: 'isDefault', label: 'Use as default scale', type: 'checkbox' },
  {
    name: 'ranges',
    label: 'Grade ranges',
    type: 'json',
    rows: 10,
    placeholder: JSON.stringify(DEFAULT_GRADE_RANGES, null, 2),
    help: 'JSON array with grade, min, max, point and remark.',
  },
];

function ExamBoard({
  exams,
  classes,
  subjects,
  years,
  school,
}: {
  exams: ExamRow[];
  classes: Option[];
  subjects: Option[];
  years: Option[];
  school: Record<string, any>;
}) {
  const router = useRouter();
  const [busy, setBusy] = React.useState<string | null>(null);
  const [resultExam, setResultExam] = React.useState<ExamRow | null>(null);
  const [resultClass, setResultClass] = React.useState('');
  const [resultSection, setResultSection] = React.useState('');
  const [sections, setSections] = React.useState<(Option & { classId: string })[]>([]);
  const [results, setResults] = React.useState<Record<string, any>[]>([]);
  const [loading, setLoading] = React.useState(false);

  const publish = async (exam: ExamRow) => {
    setBusy(exam._id);
    const result = await publishExam(exam._id);
    setBusy(null);
    if (result.ok) {
      toast.success(result.message);
      router.refresh();
    } else toast.error(result.message);
  };

  const openResults = async (exam: ExamRow) => {
    setResultExam(exam);
    setResultClass('');
    setResultSection('');
    setResults([]);
  };

  const loadResults = async (classId: string) => {
    if (!resultExam || !classId) return;
    setResultClass(classId);
    setLoading(true);
    try {
      const data = await getExamResults(resultExam._id, classId, resultSection || undefined);
      setResults(data);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not load results');
    } finally {
      setLoading(false);
    }
  };

  const exportResults = () => {
    if (!resultExam) return;
    downloadTablePdf({
      title: `${resultExam.name} results`,
      subtitle: classes.find((c) => c.value === resultClass)?.label,
      schoolName: school?.name,
      columns: ['Rank', 'Student', 'Roll', 'Obtained', 'Total', 'Percentage', 'Grade'],
      rows: results.map((r) => [r.rank, r.name, r.rollNo, r.obtained, r.total, `${r.percentage}%`, r.grade]),
      filename: `Results-${resultExam.name.replace(/\s+/g, '-')}`,
      orientation: 'portrait',
    });
  };

  const columns = React.useMemo<ColumnDef<ExamRow, any>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Exam',
        cell: ({ row }) => (
          <div>
            <p className="font-medium">{row.original.name}</p>
            <p className="text-xs capitalize text-muted-foreground">{row.original.type}</p>
          </div>
        ),
      },
      {
        accessorKey: 'startDate',
        header: 'Dates',
        cell: ({ row }) => (
          <span className="text-xs">
            {formatDate(row.original.startDate)} → {formatDate(row.original.endDate)}
          </span>
        ),
      },
      { accessorKey: 'classLabels', header: 'Classes', type: 'array' },
      { accessorKey: 'status', header: 'Status', cell: ({ getValue }) => <StatusBadge status={String(getValue())} /> },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => (
          <div className="flex items-center justify-end gap-1">
            <Button size="sm" variant="outline" onClick={() => openResults(row.original)}>
              Results
            </Button>
            {row.original.status !== 'published' ? (
              <Button size="sm" onClick={() => publish(row.original)} loading={busy === row.original._id}>
                <Send className="h-3.5 w-3.5" /> Publish
              </Button>
            ) : null}
          </div>
        ),
      },
    ],
    [busy]
  );

  return (
    <div className="space-y-4">
      <CrudManager
        entity="Exams"
        rows={exams}
        columns={examColumns}
        fields={examFields(classes, years)}
        createAction={createExam}
        updateAction={updateExam}
        deleteAction={deleteExam}
        exportName="exams"
        createLabel="Add exam"
        emptyDescription="Create an exam session, then add papers and marks."
      />

      <div className="rounded-xl border bg-card p-4">
        <p className="mb-3 text-sm font-semibold">Published results</p>
        <DataTable
          columns={columns}
          data={exams}
          searchPlaceholder="Search exams…"
          exportName="exam-status"
          pageSize={5}
          emptyDescription="No exams yet."
        />
      </div>

      {resultExam ? (
        <Card>
          <CardHeader>
            <CardTitle>{resultExam.name} · results</CardTitle>
            <CardDescription>Select a class to compute ranks and grades.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap items-end gap-2">
              <div className="space-y-1">
                <Label className="text-xs">Class</Label>
                <Select className="h-8 w-40" value={resultClass} onChange={(e) => loadResults(e.target.value)}>
                  <option value="">Select class…</option>
                  {classes.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </Select>
              </div>
              <Button variant="outline" size="sm" onClick={exportResults} disabled={!results.length}>
                <Download className="h-4 w-4" /> Export PDF
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setResultExam(null)}>
                Close
              </Button>
            </div>

            {loading ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Computing results…</p>
            ) : results.length ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                      <th className="pb-2 pr-3">Rank</th>
                      <th className="pb-2 pr-3">Student</th>
                      <th className="pb-2 pr-3">Roll</th>
                      <th className="pb-2 pr-3">Obtained</th>
                      <th className="pb-2 pr-3">%</th>
                      <th className="pb-2 pr-3">Grade</th>
                      <th className="pb-2">Report card</th>
                    </tr>
                  </thead>
                  <tbody>
                    {results.map((result) => (
                      <tr key={result.studentId} className="border-b last:border-0">
                        <td className="py-2 pr-3">{result.rank}</td>
                        <td className="py-2 pr-3 font-medium">{result.name}</td>
                        <td className="py-2 pr-3">{result.rollNo}</td>
                        <td className="py-2 pr-3">
                          {result.obtained}/{result.total}
                        </td>
                        <td className="py-2 pr-3">{result.percentage}%</td>
                        <td className="py-2 pr-3">{result.grade}</td>
                        <td className="py-2">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              downloadReportCard({
                                school: school as never,
                                student: { firstName: result.name, admissionNo: result.admissionNo, rollNo: result.rollNo },
                                exam: { name: resultExam.name, startDate: resultExam.startDate },
                                className: classes.find((c) => c.value === resultClass)?.label,
                                marks: result.subjects,
                                obtained: result.obtained,
                                total: result.total,
                                percentage: result.percentage,
                                grade: result.grade,
                                gradePoint: result.gradePoint,
                                rank: result.rank,
                                outOf: results.length,
                              })
                            }
                          >
                            PDF
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : resultClass ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No marks recorded for this class.</p>
            ) : (
              <p className="py-6 text-center text-sm text-muted-foreground">Choose a class to view results.</p>
            )}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

const examColumns: CrudColumn[] = [
  { key: 'name', header: 'Exam', subKey: 'type' },
  { key: 'startDate', header: 'Start', type: 'date' },
  { key: 'endDate', header: 'End', type: 'date' },
  { key: 'classLabels', header: 'Classes', type: 'array' },
  { key: 'status', header: 'Status', type: 'badge' },
];

function examFields(classes: Option[], years: Option[]): CrudField[] {
  return [
    { name: 'name', label: 'Exam name', required: true, placeholder: 'Mid Term 2026' },
    {
      name: 'type',
      label: 'Type',
      type: 'select',
      defaultValue: 'monthly',
      options: ['monthly', 'midterm', 'final', 'quiz', 'annual'].map((t) => ({ value: t, label: t })),
    },
    { name: 'academicYearId', label: 'Session', type: 'select', options: years },
    { name: 'classIds', label: 'Classes', type: 'multiselect', options: classes },
    { name: 'startDate', label: 'Start date', type: 'date', required: true },
    { name: 'endDate', label: 'End date', type: 'date', required: true },
    {
      name: 'status',
      label: 'Status',
      type: 'select',
      defaultValue: 'scheduled',
      options: ['scheduled', 'ongoing', 'completed', 'published'].map((s) => ({ value: s, label: s })),
    },
    { name: 'description', label: 'Description', type: 'textarea' },
  ];
}

function MarksEntry({
  exams,
  classes,
  sections,
  subjects,
}: {
  exams: ExamRow[];
  classes: Option[];
  sections: (Option & { classId: string })[];
  subjects: Option[];
}) {
  const router = useRouter();
  const [examId, setExamId] = React.useState('');
  const [classId, setClassId] = React.useState('');
  const [sectionId, setSectionId] = React.useState('');
  const [subjectId, setSubjectId] = React.useState('');
  const [students, setStudents] = React.useState<Record<string, any>[]>([]);
  const [totalMarks, setTotalMarks] = React.useState(100);
  const [loading, setLoading] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  const filteredSections = sections.filter((s) => s.classId === classId);

  const load = async () => {
    if (!examId || !classId || !subjectId) return toast.error('Select exam, class and subject');
    setLoading(true);
    try {
      const data = await getMarksSheet(examId, classId, sectionId, subjectId);
      setStudents(data.students ?? []);
      setTotalMarks(data.totalMarks ?? 100);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not load marks sheet');
    } finally {
      setLoading(false);
    }
  };

  const update = (index: number, patch: Record<string, unknown>) => {
    setStudents((prev) => prev.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  };

  const save = async () => {
    if (!students.length) return toast.error('No students loaded');
    setSaving(true);
    const fd = new FormData();
    fd.append('examId', examId);
    fd.append('classId', classId);
    fd.append('subjectId', subjectId);
    fd.append(
      'entries',
      JSON.stringify(
        students.map((s) => ({
          studentId: s._id,
          obtained: Number(s.obtained || 0),
          total: Number(totalMarks),
          isAbsent: Boolean(s.isAbsent),
          remarks: s.remarks ?? '',
        }))
      )
    );
    const result = await saveMarks(fd);
    setSaving(false);
    if (result.ok) {
      toast.success(result.message);
      router.refresh();
    } else toast.error(result.message);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Marks entry</CardTitle>
        <CardDescription>Enter subject marks for a class. Grades are calculated automatically.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="space-y-1.5">
            <Label>Exam</Label>
            <Select value={examId} onChange={(e) => setExamId(e.target.value)}>
              <option value="">Select exam…</option>
              {exams.map((exam) => (
                <option key={exam._id} value={exam._id}>
                  {exam.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Class</Label>
            <Select
              value={classId}
              onChange={(e) => {
                setClassId(e.target.value);
                setSectionId('');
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
            <Select value={sectionId} onChange={(e) => setSectionId(e.target.value)}>
              <option value="">All sections</option>
              {filteredSections.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Subject</Label>
            <Select value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
              <option value="">Select subject…</option>
              {subjects.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </Select>
          </div>
          <div className="flex items-end gap-2">
            <div className="w-20 space-y-1.5">
              <Label>Total</Label>
              <Input type="number" min={1} value={totalMarks} onChange={(e) => setTotalMarks(Number(e.target.value))} />
            </div>
            <Button className="flex-1" onClick={load} loading={loading}>
              Load
            </Button>
          </div>
        </div>

        {students.length ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="pb-2 pr-3">Student</th>
                    <th className="pb-2 pr-3">Roll</th>
                    <th className="pb-2 pr-3">Marks</th>
                    <th className="pb-2 pr-3">Absent</th>
                    <th className="pb-2">Remarks</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((student, index) => (
                    <tr key={student._id} className="border-b last:border-0">
                      <td className="py-2 pr-3 font-medium">{student.name}</td>
                      <td className="py-2 pr-3 text-muted-foreground">{student.rollNo}</td>
                      <td className="py-2 pr-3">
                        <Input
                          type="number"
                          min={0}
                          max={totalMarks}
                          className="h-8 w-24"
                          value={student.obtained}
                          disabled={student.isAbsent}
                          onChange={(e) => update(index, { obtained: e.target.value })}
                        />
                      </td>
                      <td className="py-2 pr-3">
                        <input
                          type="checkbox"
                          className="h-4 w-4"
                          checked={Boolean(student.isAbsent)}
                          onChange={(e) => update(index, { isAbsent: e.target.checked, obtained: 0 })}
                        />
                      </td>
                      <td className="py-2">
                        <Input
                          className="h-8"
                          value={student.remarks}
                          onChange={(e) => update(index, { remarks: e.target.value })}
                          placeholder="Optional"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex justify-end">
              <Button onClick={save} loading={saving}>
                <Save className="h-4 w-4" /> Save marks
              </Button>
            </div>
          </>
        ) : (
          <EmptyState
            title="Load a marks sheet"
            description="Choose an exam, class and subject, then load the roster to enter marks."
          />
        )}
      </CardContent>
    </Card>
  );
}
