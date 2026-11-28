'use client';

import * as React from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CrudManager, type CrudColumn, type CrudField } from '@/components/crud-manager';
import { createTeacher, updateTeacher, deleteTeacher, createStaff, updateStaff, deleteStaff } from '@/actions/teachers';

interface Option {
  value: string;
  label: string;
}

export function PeopleManager({
  teachers,
  staff,
  subjects,
  classes,
}: {
  teachers: Record<string, any>[];
  staff: Record<string, any>[];
  subjects: Option[];
  classes: Option[];
}) {
  const [tab, setTab] = React.useState('teachers');

  const teacherColumns: CrudColumn[] = [
    { key: 'fullName', header: 'Teacher', subKey: 'employeeId' },
    { key: 'designation', header: 'Designation', subKey: 'department' },
    { key: 'phone', header: 'Phone', subKey: 'email' },
    { key: 'qualification', header: 'Qualification' },
    { key: 'classesLabel', header: 'Classes', type: 'array' },
    { key: 'status', header: 'Status', type: 'badge' },
  ];

  const teacherFields: CrudField[] = [
    { name: 'firstName', label: 'First name', required: true },
    { name: 'lastName', label: 'Last name' },
    {
      name: 'gender',
      label: 'Gender',
      type: 'select',
      defaultValue: 'male',
      options: [
        { value: 'male', label: 'Male' },
        { value: 'female', label: 'Female' },
        { value: 'other', label: 'Other' },
      ],
    },
    { name: 'dob', label: 'Date of birth', type: 'date' },
    { name: 'employeeId', label: 'Employee ID', help: 'Leave blank to auto-generate', disabledOnEdit: true },
    { name: 'phone', label: 'Phone', type: 'tel' },
    { name: 'email', label: 'Email', type: 'email', help: 'Used to create the teacher login' },
    { name: 'cnic', label: 'CNIC' },
    { name: 'designation', label: 'Designation', defaultValue: 'Teacher' },
    { name: 'department', label: 'Department', defaultValue: 'Academics' },
    { name: 'qualification', label: 'Qualification', placeholder: 'MSc Mathematics' },
    { name: 'specialization', label: 'Specialization' },
    { name: 'experienceYears', label: 'Experience (years)', type: 'number', min: 0, defaultValue: 0 },
    { name: 'joiningDate', label: 'Joining date', type: 'date' },
    { name: 'subjects', label: 'Subjects', type: 'multiselect', options: subjects },
    { name: 'classes', label: 'Classes', type: 'multiselect', options: classes },
    { name: 'salaryBasic', label: 'Basic salary', type: 'number', min: 0, defaultValue: 0 },
    { name: 'salaryHouseRent', label: 'House rent', type: 'number', min: 0, defaultValue: 0 },
    { name: 'salaryAllowances', label: 'Allowances', type: 'number', min: 0, defaultValue: 0 },
    { name: 'salaryDeductions', label: 'Deductions', type: 'number', min: 0, defaultValue: 0 },
    {
      name: 'status',
      label: 'Status',
      type: 'select',
      defaultValue: 'active',
      options: [
        { value: 'active', label: 'Active' },
        { value: 'inactive', label: 'Inactive' },
        { value: 'resigned', label: 'Resigned' },
      ],
    },
    { name: 'address', label: 'Address', type: 'textarea' },
    { name: 'notes', label: 'Notes', type: 'textarea' },
  ];

  const staffColumns: CrudColumn[] = [
    { key: 'fullName', header: 'Staff member', subKey: 'employeeId' },
    { key: 'designation', header: 'Designation', subKey: 'department' },
    { key: 'phone', header: 'Phone', subKey: 'email' },
    { key: 'salaryBasic', header: 'Basic salary', type: 'currency' },
    { key: 'status', header: 'Status', type: 'badge' },
  ];

  const staffFields: CrudField[] = [
    { name: 'firstName', label: 'First name', required: true },
    { name: 'lastName', label: 'Last name' },
    { name: 'employeeId', label: 'Employee ID', help: 'Leave blank to auto-generate', disabledOnEdit: true },
    { name: 'phone', label: 'Phone', type: 'tel' },
    { name: 'email', label: 'Email', type: 'email' },
    { name: 'designation', label: 'Designation', defaultValue: 'Staff' },
    { name: 'department', label: 'Department', defaultValue: 'Administration' },
    { name: 'qualification', label: 'Qualification' },
    { name: 'joiningDate', label: 'Joining date', type: 'date' },
    { name: 'salaryBasic', label: 'Basic salary', type: 'number', min: 0, defaultValue: 0 },
    { name: 'salaryAllowances', label: 'Allowances', type: 'number', min: 0, defaultValue: 0 },
    { name: 'salaryDeductions', label: 'Deductions', type: 'number', min: 0, defaultValue: 0 },
    {
      name: 'status',
      label: 'Status',
      type: 'select',
      defaultValue: 'active',
      options: [
        { value: 'active', label: 'Active' },
        { value: 'inactive', label: 'Inactive' },
        { value: 'resigned', label: 'Resigned' },
      ],
    },
  ];

  return (
    <Tabs value={tab} onValueChange={setTab}>
      <TabsList>
        <TabsTrigger value="teachers">Teachers ({teachers.length})</TabsTrigger>
        <TabsTrigger value="staff">Staff ({staff.length})</TabsTrigger>
      </TabsList>
      <TabsContent value="teachers" className="mt-4">
        <CrudManager
          entity="Teachers"
          rows={teachers}
          columns={teacherColumns}
          fields={teacherFields}
          createAction={createTeacher}
          updateAction={updateTeacher}
          deleteAction={deleteTeacher}
          exportName="teachers"
          createLabel="Add teacher"
          emptyDescription="Add teaching staff. A login account is created automatically."
        />
      </TabsContent>
      <TabsContent value="staff" className="mt-4">
        <CrudManager
          entity="Staff"
          rows={staff}
          columns={staffColumns}
          fields={staffFields}
          createAction={createStaff}
          updateAction={updateStaff}
          deleteAction={deleteStaff}
          exportName="staff"
          createLabel="Add staff"
          emptyDescription="Add non-teaching staff such as accountants, drivers and guards."
        />
      </TabsContent>
    </Tabs>
  );
}
