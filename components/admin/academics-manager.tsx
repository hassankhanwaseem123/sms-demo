'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Plus, Save, Trash2 } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CrudManager, type CrudColumn, type CrudField } from '@/components/crud-manager';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  createAcademicYear,
  updateAcademicYear,
  deleteAcademicYear,
  createClass,
  updateClass,
  deleteClass,
  createSection,
  updateSection,
  deleteSection,
  createSubject,
  updateSubject,
  deleteSubject,
  saveTimetable,
} from '@/actions/academic';

interface Option {
  value: string;
  label: string;
}

interface Period {
  period: number;
  startTime: string;
  endTime: string;
  subjectId: string;
  teacherId: string;
  room: string;
}

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const emptyPeriod = (index: number): Period => ({
  period: index + 1,
  startTime: '',
  endTime: '',
  subjectId: '',
  teacherId: '',
  room: '',
});

export function AcademicsManager({
  years,
  classes,
  sections,
  subjects,
  teachers,
  timetables,
}: {
  years: Record<string, any>[];
  classes: Record<string, any>[];
  sections: Record<string, any>[];
  subjects: Record<string, any>[];
  teachers: Option[];
  timetables: { sectionId: string; day: string; periods: Period[] }[];
}) {
  const yearColumns: CrudColumn[] = [
    { key: 'name', header: 'Session' },
    { key: 'startDate', header: 'Start', type: 'date' },
    { key: 'endDate', header: 'End', type: 'date' },
    { key: 'isCurrent', header: 'Current', type: 'boolean' },
  ];
  const yearFields: CrudField[] = [
    { name: 'name', label: 'Session name', required: true, placeholder: '2026-2027' },
    { name: 'startDate', label: 'Start date', type: 'date', required: true },
    { name: 'endDate', label: 'End date', type: 'date', required: true },
    { name: 'isCurrent', label: 'Set as current session', type: 'checkbox' },
  ];

  const classColumns: CrudColumn[] = [
    { key: 'name', header: 'Class' },
    { key: 'numericOrder', header: 'Order', type: 'number' },
    { key: 'classTeacherName', header: 'Class teacher' },
    { key: 'studentCount', header: 'Students', type: 'number' },
  ];
  const classFields: CrudField[] = [
    { name: 'name', label: 'Class name', required: true, placeholder: 'Grade 5' },
    { name: 'numericOrder', label: 'Order', type: 'number', min: 0, defaultValue: 0 },
    {
      name: 'academicYearId',
      label: 'Academic session',
      type: 'select',
      options: years.map((y) => ({ value: String(y._id), label: y.name })),
    },
    { name: 'classTeacherId', label: 'Class teacher', type: 'select', options: teachers },
    { name: 'description', label: 'Description', type: 'textarea' },
  ];

  const sectionColumns: CrudColumn[] = [
    { key: 'name', header: 'Section' },
    { key: 'className', header: 'Class' },
    { key: 'capacity', header: 'Capacity', type: 'number' },
    { key: 'room', header: 'Room' },
  ];
  const sectionFields: CrudField[] = [
    {
      name: 'classId',
      label: 'Class',
      type: 'select',
      required: true,
      options: classes.map((c) => ({ value: String(c._id), label: c.name })),
    },
    { name: 'name', label: 'Section name', required: true, placeholder: 'A' },
    { name: 'capacity', label: 'Capacity', type: 'number', min: 1, defaultValue: 40 },
    { name: 'classTeacherId', label: 'Class teacher', type: 'select', options: teachers },
    { name: 'room', label: 'Room' },
  ];

  const subjectColumns: CrudColumn[] = [
    { key: 'name', header: 'Subject', subKey: 'code' },
    { key: 'classLabels', header: 'Classes', type: 'array' },
    { key: 'maxMarks', header: 'Max marks', type: 'number' },
    { key: 'passMarks', header: 'Pass marks', type: 'number' },
    { key: 'isElective', header: 'Elective', type: 'boolean' },
  ];
  const subjectFields: CrudField[] = [
    { name: 'name', label: 'Subject name', required: true, placeholder: 'Mathematics' },
    { name: 'code', label: 'Code', placeholder: 'MATH' },
    { name: 'classIds', label: 'Classes', type: 'multiselect', options: classes.map((c) => ({ value: String(c._id), label: c.name })) },
    { name: 'teacherIds', label: 'Teachers', type: 'multiselect', options: teachers },
    { name: 'maxMarks', label: 'Max marks', type: 'number', min: 1, defaultValue: 100 },
    { name: 'passMarks', label: 'Pass marks', type: 'number', min: 0, defaultValue: 40 },
    { name: 'isElective', label: 'Elective subject', type: 'checkbox' },
  ];

  return (
    <Tabs defaultValue="classes">
      <TabsList className="flex-wrap">
        <TabsTrigger value="classes">Classes</TabsTrigger>
        <TabsTrigger value="sections">Sections</TabsTrigger>
        <TabsTrigger value="subjects">Subjects</TabsTrigger>
        <TabsTrigger value="years">Sessions</TabsTrigger>
        <TabsTrigger value="timetable">Timetable</TabsTrigger>
      </TabsList>

      <TabsContent value="classes" className="mt-4">
        <CrudManager
          entity="Classes"
          rows={classes}
          columns={classColumns}
          fields={classFields}
          createAction={createClass}
          updateAction={updateClass}
          deleteAction={deleteClass}
          exportName="classes"
          createLabel="Add class"
          emptyDescription="Create classes such as Grade 1, Grade 2 or Batch A."
        />
      </TabsContent>

      <TabsContent value="sections" className="mt-4">
        <CrudManager
          entity="Sections"
          rows={sections}
          columns={sectionColumns}
          fields={sectionFields}
          createAction={createSection}
          updateAction={updateSection}
          deleteAction={deleteSection}
          exportName="sections"
          createLabel="Add section"
          emptyDescription="Create sections to split each class into groups."
        />
      </TabsContent>

      <TabsContent value="subjects" className="mt-4">
        <CrudManager
          entity="Subjects"
          rows={subjects}
          columns={subjectColumns}
          fields={subjectFields}
          createAction={createSubject}
          updateAction={updateSubject}
          deleteAction={deleteSubject}
          exportName="subjects"
          createLabel="Add subject"
          emptyDescription="Add the subjects taught at your school."
        />
      </TabsContent>

      <TabsContent value="years" className="mt-4">
        <CrudManager
          entity="Sessions"
          rows={years}
          columns={yearColumns}
          fields={yearFields}
          createAction={createAcademicYear}
          updateAction={updateAcademicYear}
          deleteAction={deleteAcademicYear}
          exportName="academic-years"
          createLabel="Add session"
          emptyDescription="Create academic sessions such as 2026-2027."
        />
      </TabsContent>

      <TabsContent value="timetable" className="mt-4">
        <TimetableEditor classes={classes} sections={sections} subjects={subjects} teachers={teachers} timetables={timetables} />
      </TabsContent>
    </Tabs>
  );
}

function TimetableEditor({
  classes,
  sections,
  subjects,
  teachers,
  timetables,
}: {
  classes: Record<string, any>[];
  sections: Record<string, any>[];
  subjects: Record<string, any>[];
  teachers: Option[];
  timetables: { sectionId: string; day: string; periods: Period[] }[];
}) {
  const router = useRouter();
  const [classId, setClassId] = React.useState('');
  const [sectionId, setSectionId] = React.useState('');
  const [day, setDay] = React.useState('Monday');
  const [periods, setPeriods] = React.useState<Period[]>([emptyPeriod(0)]);
  const [saving, setSaving] = React.useState(false);

  const filteredSections = sections.filter((s) => !classId || String(s.classId) === classId);

  React.useEffect(() => {
    const existing = timetables.find((t) => t.sectionId === sectionId && t.day === day);
    setPeriods(existing?.periods?.length ? existing.periods : [emptyPeriod(0)]);
  }, [sectionId, day, timetables]);

  const update = (index: number, patch: Partial<Period>) => {
    setPeriods((prev) => prev.map((p, i) => (i === index ? { ...p, ...patch } : p)));
  };

  const save = async () => {
    if (!classId || !sectionId) return toast.error('Select a class and section');
    setSaving(true);
    const fd = new FormData();
    fd.append('classId', classId);
    fd.append('sectionId', sectionId);
    fd.append('day', day);
    fd.append('periods', JSON.stringify(periods));
    const result = await saveTimetable(fd);
    setSaving(false);
    if (result.ok) {
      toast.success(result.message);
      router.refresh();
    } else toast.error(result.message);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Weekly timetable</CardTitle>
        <CardDescription>Build the period schedule for each section and day.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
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
                <option key={String(c._id)} value={String(c._id)}>
                  {c.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Section</Label>
            <Select value={sectionId} onChange={(e) => setSectionId(e.target.value)}>
              <option value="">Select section…</option>
              {filteredSections.map((s) => (
                <option key={String(s._id)} value={String(s._id)}>
                  {s.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Day</Label>
            <Select value={day} onChange={(e) => setDay(e.target.value)}>
              {DAYS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <div className="space-y-3">
          {periods.map((period, index) => (
            <div key={index} className="grid gap-2 rounded-lg border p-3 sm:grid-cols-12">
              <div className="sm:col-span-1">
                <Label className="text-xs">Period</Label>
                <Input
                  type="number"
                  min={1}
                  value={period.period}
                  onChange={(e) => update(index, { period: Number(e.target.value) })}
                />
              </div>
              <div className="sm:col-span-2">
                <Label className="text-xs">Start</Label>
                <Input type="time" value={period.startTime} onChange={(e) => update(index, { startTime: e.target.value })} />
              </div>
              <div className="sm:col-span-2">
                <Label className="text-xs">End</Label>
                <Input type="time" value={period.endTime} onChange={(e) => update(index, { endTime: e.target.value })} />
              </div>
              <div className="sm:col-span-3">
                <Label className="text-xs">Subject</Label>
                <Select value={period.subjectId} onChange={(e) => update(index, { subjectId: e.target.value })}>
                  <option value="">Select…</option>
                  {subjects.map((s) => (
                    <option key={String(s._id)} value={String(s._id)}>
                      {s.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="sm:col-span-2">
                <Label className="text-xs">Teacher</Label>
                <Select value={period.teacherId} onChange={(e) => update(index, { teacherId: e.target.value })}>
                  <option value="">Select…</option>
                  {teachers.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="flex items-end gap-1 sm:col-span-2">
                <div className="flex-1">
                  <Label className="text-xs">Room</Label>
                  <Input value={period.room} onChange={(e) => update(index, { room: e.target.value })} />
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-destructive"
                  onClick={() => setPeriods((prev) => prev.filter((_, i) => i !== index))}
                  aria-label="Remove period"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap justify-between gap-2">
          <Button variant="outline" size="sm" onClick={() => setPeriods((prev) => [...prev, emptyPeriod(prev.length)])}>
            <Plus className="h-4 w-4" /> Add period
          </Button>
          <Button size="sm" onClick={save} loading={saving}>
            <Save className="h-4 w-4" /> Save timetable
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
