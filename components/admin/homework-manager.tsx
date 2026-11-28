'use client';

import * as React from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CrudManager, type CrudColumn, type CrudField } from '@/components/crud-manager';
import { createHomework, updateHomework, deleteHomework, createMaterial, updateMaterial, deleteMaterial } from '@/actions/content';

interface Option {
  value: string;
  label: string;
}

export function HomeworkManager({
  homework,
  materials,
  classes,
  sections,
  subjects,
  teachers,
}: {
  homework: Record<string, any>[];
  materials: Record<string, any>[];
  classes: Option[];
  sections: Option[];
  subjects: Option[];
  teachers: Option[];
}) {
  const homeworkColumns: CrudColumn[] = [
    { key: 'title', header: 'Homework', subKey: 'subjectName' },
    { key: 'className', header: 'Class', subKey: 'sectionName' },
    { key: 'teacherName', header: 'Assigned by' },
    { key: 'dueDate', header: 'Due', type: 'date' },
    { key: 'maxMarks', header: 'Marks', type: 'number' },
    { key: 'submissions', header: 'Submitted', type: 'number' },
    { key: 'status', header: 'Status', type: 'badge' },
  ];

  const homeworkFields: CrudField[] = [
    { name: 'title', label: 'Title', required: true, span: 2 },
    { name: 'classId', label: 'Class', type: 'select', required: true, options: classes },
    { name: 'sectionId', label: 'Section', type: 'select', options: sections },
    { name: 'subjectId', label: 'Subject', type: 'select', required: true, options: subjects },
    { name: 'teacherId', label: 'Assign to teacher', type: 'select', required: true, options: teachers },
    { name: 'dueDate', label: 'Due date', type: 'date', required: true },
    { name: 'maxMarks', label: 'Max marks', type: 'number', min: 0, defaultValue: 10 },
    {
      name: 'status',
      label: 'Status',
      type: 'select',
      defaultValue: 'open',
      options: [
        { value: 'open', label: 'Open' },
        { value: 'closed', label: 'Closed' },
      ],
    },
    { name: 'description', label: 'Instructions', type: 'textarea' },
    { name: 'attachmentUrl', label: 'Attachment URL', help: 'Upload a file and paste its URL, or leave blank' },
    { name: 'attachmentName', label: 'Attachment name' },
  ];

  const materialColumns: CrudColumn[] = [
    { key: 'title', header: 'Material', subKey: 'subjectName' },
    { key: 'className', header: 'Class', subKey: 'sectionName' },
    { key: 'type', header: 'Type', type: 'badge' },
    { key: 'teacherName', header: 'Uploaded by' },
  ];

  const materialFields: CrudField[] = [
    { name: 'title', label: 'Title', required: true, span: 2 },
    { name: 'classId', label: 'Class', type: 'select', required: true, options: classes },
    { name: 'sectionId', label: 'Section', type: 'select', options: sections },
    { name: 'subjectId', label: 'Subject', type: 'select', required: true, options: subjects },
    { name: 'teacherId', label: 'Uploaded by', type: 'select', options: teachers },
    {
      name: 'type',
      label: 'Type',
      type: 'select',
      defaultValue: 'pdf',
      options: [
        { value: 'pdf', label: 'PDF' },
        { value: 'link', label: 'Link' },
        { value: 'video', label: 'Video' },
        { value: 'note', label: 'Note' },
      ],
    },
    { name: 'url', label: 'URL', required: true, span: 2 },
    { name: 'description', label: 'Description', type: 'textarea' },
  ];

  return (
    <Tabs defaultValue="homework">
      <TabsList>
        <TabsTrigger value="homework">Homework ({homework.length})</TabsTrigger>
        <TabsTrigger value="materials">Study material ({materials.length})</TabsTrigger>
      </TabsList>
      <TabsContent value="homework" className="mt-4">
        <CrudManager
          entity="Homework"
          rows={homework}
          columns={homeworkColumns}
          fields={homeworkFields}
          createAction={createHomework}
          updateAction={updateHomework}
          deleteAction={deleteHomework}
          exportName="homework"
          createLabel="Post homework"
          emptyDescription="Post homework for a class. Students can submit online."
        />
      </TabsContent>
      <TabsContent value="materials" className="mt-4">
        <CrudManager
          entity="Study material"
          rows={materials}
          columns={materialColumns}
          fields={materialFields}
          createAction={createMaterial}
          updateAction={updateMaterial}
          deleteAction={deleteMaterial}
          exportName="study-material"
          createLabel="Add material"
          emptyDescription="Share notes, PDFs and links with students."
        />
      </TabsContent>
    </Tabs>
  );
}
