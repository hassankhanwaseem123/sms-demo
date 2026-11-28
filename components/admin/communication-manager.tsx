'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Check, MessageSquare, Plus, X } from 'lucide-react';
import type { ColumnDef } from '@tanstack/react-table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DataTable } from '@/components/data-table';
import { CrudManager, type CrudColumn, type CrudField } from '@/components/crud-manager';
import { Button } from '@/components/ui/button';
import { Input, Select, Textarea } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { StatusBadge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  createNotice,
  updateNotice,
  deleteNotice,
  createEvent,
  updateEvent,
  deleteEvent,
  createHoliday,
  updateHoliday,
  deleteHoliday,
  reviewLeave,
  sendMessage,
  reviewComplaint,
} from '@/actions/content';
import { formatDate } from '@/lib/utils';

interface Option {
  value: string;
  label: string;
}

export interface LeaveRow {
  _id: string;
  requesterName: string;
  requesterType: string;
  fromDate: string;
  toDate: string;
  reason: string;
  status: string;
  reviewNote: string;
}

export interface MessageRow {
  _id: string;
  fromName: string;
  subject: string;
  body: string;
  audience: string;
  recipients: number;
  createdAt: string;
}

export interface ComplaintRow {
  _id: string;
  byName: string;
  against: string;
  subject: string;
  description: string;
  status: string;
  response: string;
  createdAt: string;
}

export function CommunicationManager({
  notices,
  events,
  holidays,
  leaves,
  messages,
  complaints,
  classes,
  users,
}: {
  notices: Record<string, any>[];
  events: Record<string, any>[];
  holidays: Record<string, any>[];
  leaves: LeaveRow[];
  messages: MessageRow[];
  complaints: ComplaintRow[];
  classes: Option[];
  users: Option[];
}) {
  const noticeColumns: CrudColumn[] = [
    { key: 'title', header: 'Notice', subKey: 'body' },
    { key: 'audience', header: 'Audience', type: 'badge' },
    { key: 'className', header: 'Class' },
    { key: 'isPinned', header: 'Pinned', type: 'boolean' },
    { key: 'publishedAt', header: 'Published', type: 'date' },
  ];
  const noticeFields: CrudField[] = [
    { name: 'title', label: 'Title', required: true, span: 2 },
    { name: 'body', label: 'Notice body', type: 'textarea', rows: 5, required: true, span: 2 },
    {
      name: 'audience',
      label: 'Audience',
      type: 'select',
      defaultValue: 'all',
      options: [
        { value: 'all', label: 'Everyone' },
        { value: 'teachers', label: 'Teachers' },
        { value: 'students', label: 'Students' },
        { value: 'parents', label: 'Parents' },
        { value: 'class', label: 'A single class' },
      ],
    },
    { name: 'classId', label: 'Class (for class notices)', type: 'select', options: classes },
    { name: 'isPinned', label: 'Pin to top', type: 'checkbox' },
    { name: 'expiresAt', label: 'Expires on', type: 'date' },
  ];

  const eventColumns: CrudColumn[] = [
    { key: 'title', header: 'Event', subKey: 'location' },
    { key: 'type', header: 'Type', type: 'badge' },
    { key: 'startDate', header: 'Starts', type: 'date' },
    { key: 'endDate', header: 'Ends', type: 'date' },
    { key: 'audience', header: 'Audience', type: 'badge' },
  ];
  const eventFields: CrudField[] = [
    { name: 'title', label: 'Title', required: true, span: 2 },
    {
      name: 'type',
      label: 'Type',
      type: 'select',
      defaultValue: 'event',
      options: [
        { value: 'event', label: 'Event' },
        { value: 'exam', label: 'Exam' },
        { value: 'meeting', label: 'Meeting' },
        { value: 'sports', label: 'Sports' },
        { value: 'holiday', label: 'Holiday' },
      ],
    },
    {
      name: 'audience',
      label: 'Audience',
      type: 'select',
      defaultValue: 'all',
      options: [
        { value: 'all', label: 'Everyone' },
        { value: 'teachers', label: 'Teachers' },
        { value: 'students', label: 'Students' },
        { value: 'parents', label: 'Parents' },
      ],
    },
    { name: 'startDate', label: 'Start date', type: 'date', required: true },
    { name: 'endDate', label: 'End date', type: 'date' },
    { name: 'location', label: 'Location', span: 2 },
    { name: 'description', label: 'Description', type: 'textarea', span: 2 },
  ];

  const holidayColumns: CrudColumn[] = [
    { key: 'title', header: 'Holiday', subKey: 'description' },
    { key: 'startDate', header: 'From', type: 'date' },
    { key: 'endDate', header: 'To', type: 'date' },
  ];
  const holidayFields: CrudField[] = [
    { name: 'title', label: 'Holiday', required: true, span: 2 },
    { name: 'startDate', label: 'From', type: 'date', required: true },
    { name: 'endDate', label: 'To', type: 'date', required: true },
    { name: 'description', label: 'Description', type: 'textarea', span: 2 },
  ];

  return (
    <Tabs defaultValue="notices">
      <TabsList className="flex-wrap">
        <TabsTrigger value="notices">Notices</TabsTrigger>
        <TabsTrigger value="events">Events</TabsTrigger>
        <TabsTrigger value="holidays">Holidays</TabsTrigger>
        <TabsTrigger value="leave">Leave requests ({leaves.filter((l) => l.status === 'pending').length})</TabsTrigger>
        <TabsTrigger value="messages">Messages</TabsTrigger>
        <TabsTrigger value="complaints">Complaints</TabsTrigger>
      </TabsList>

      <TabsContent value="notices" className="mt-4">
        <CrudManager
          entity="Notices"
          rows={notices}
          columns={noticeColumns}
          fields={noticeFields}
          createAction={createNotice}
          updateAction={updateNotice}
          deleteAction={deleteNotice}
          exportName="notices"
          createLabel="Publish notice"
          emptyDescription="Publish announcements for the whole school or a single class."
        />
      </TabsContent>

      <TabsContent value="events" className="mt-4">
        <CrudManager
          entity="Events"
          rows={events}
          columns={eventColumns}
          fields={eventFields}
          createAction={createEvent}
          updateAction={updateEvent}
          deleteAction={deleteEvent}
          exportName="events"
          createLabel="Add event"
          emptyDescription="Add exams, meetings, sports days and other events to the calendar."
        />
      </TabsContent>

      <TabsContent value="holidays" className="mt-4">
        <CrudManager
          entity="Holidays"
          rows={holidays}
          columns={holidayColumns}
          fields={holidayFields}
          createAction={createHoliday}
          updateAction={updateHoliday}
          deleteAction={deleteHoliday}
          exportName="holidays"
          createLabel="Add holiday"
          emptyDescription="Maintain the school holiday calendar."
        />
      </TabsContent>

      <TabsContent value="leave" className="mt-4">
        <LeaveBoard leaves={leaves} />
      </TabsContent>

      <TabsContent value="messages" className="mt-4">
        <MessageBoard messages={messages} classes={classes} users={users} />
      </TabsContent>

      <TabsContent value="complaints" className="mt-4">
        <ComplaintBoard complaints={complaints} />
      </TabsContent>
    </Tabs>
  );
}

function LeaveBoard({ leaves }: { leaves: LeaveRow[] }) {
  const router = useRouter();
  const [busy, setBusy] = React.useState<string | null>(null);

  const review = async (leave: LeaveRow, status: 'approved' | 'rejected') => {
    setBusy(leave._id);
    const result = await reviewLeave(leave._id, status);
    setBusy(null);
    if (result.ok) {
      toast.success(result.message);
      router.refresh();
    } else toast.error(result.message);
  };

  const columns = React.useMemo<ColumnDef<LeaveRow, any>[]>(
    () => [
      {
        accessorKey: 'requesterName',
        header: 'Requester',
        cell: ({ row }) => (
          <div>
            <p className="font-medium">{row.original.requesterName || '—'}</p>
            <p className="text-xs capitalize text-muted-foreground">{row.original.requesterType}</p>
          </div>
        ),
      },
      {
        accessorKey: 'fromDate',
        header: 'Dates',
        cell: ({ row }) => (
          <span className="text-xs">
            {formatDate(row.original.fromDate)} → {formatDate(row.original.toDate)}
          </span>
        ),
      },
      { accessorKey: 'reason', header: 'Reason' },
      { accessorKey: 'status', header: 'Status', cell: ({ getValue }) => <StatusBadge status={String(getValue())} /> },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) =>
          row.original.status === 'pending' ? (
            <div className="flex items-center justify-end gap-1">
              <Button
                size="sm"
                variant="outline"
                onClick={() => review(row.original, 'approved')}
                loading={busy === row.original._id}
              >
                <Check className="h-3.5 w-3.5" /> Approve
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="text-destructive"
                onClick={() => review(row.original, 'rejected')}
                loading={busy === row.original._id}
              >
                <X className="h-3.5 w-3.5" /> Reject
              </Button>
            </div>
          ) : (
            <span className="text-xs text-muted-foreground">{row.original.reviewNote || 'Reviewed'}</span>
          ),
      },
    ],
    [busy]
  );

  return (
    <DataTable
      columns={columns}
      data={leaves}
      searchPlaceholder="Search leave requests…"
      exportName="leave-requests"
      pageSize={10}
      emptyDescription="No leave requests submitted yet."
    />
  );
}

function MessageBoard({
  messages,
  classes,
  users,
}: {
  messages: MessageRow[];
  classes: Option[];
  users: Option[];
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [audience, setAudience] = React.useState('all');
  const [role, setRole] = React.useState('teacher');
  const [classId, setClassId] = React.useState('');
  const [toUserIds, setToUserIds] = React.useState<string[]>([]);
  const [subject, setSubject] = React.useState('');
  const [body, setBody] = React.useState('');

  const send = async () => {
    if (!subject.trim() || !body.trim()) return toast.error('Subject and message are required');
    setBusy(true);
    const fd = new FormData();
    fd.append('audience', audience);
    fd.append('role', role);
    fd.append('classId', classId);
    fd.append('toUserIds', JSON.stringify(toUserIds));
    fd.append('subject', subject);
    fd.append('body', body);
    const result = await sendMessage(fd);
    setBusy(false);
    if (result.ok) {
      toast.success(result.message);
      setOpen(false);
      setSubject('');
      setBody('');
      setToUserIds([]);
      router.refresh();
    } else toast.error(result.message);
  };

  const columns = React.useMemo<ColumnDef<MessageRow, any>[]>(
    () => [
      {
        accessorKey: 'subject',
        header: 'Message',
        cell: ({ row }) => (
          <div className="max-w-md">
            <p className="font-medium">{row.original.subject}</p>
            <p className="line-clamp-2 text-xs text-muted-foreground">{row.original.body}</p>
          </div>
        ),
      },
      { accessorKey: 'fromName', header: 'From' },
      { accessorKey: 'audience', header: 'Audience', cell: ({ getValue }) => <StatusBadge status={String(getValue())} /> },
      { accessorKey: 'recipients', header: 'Recipients', },
      { accessorKey: 'createdAt', header: 'Sent', cell: ({ getValue }) => formatDate(String(getValue())) },
    ],
    []
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{messages.length} message(s) sent</p>
        <Button size="sm" onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" /> Compose
        </Button>
      </div>

      <DataTable
        columns={columns}
        data={messages}
        searchPlaceholder="Search messages…"
        exportName="messages"
        pageSize={10}
        emptyDescription="Send in-app messages to staff, students or parents."
      />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Compose message</DialogTitle>
            <DialogDescription>Messages appear in the recipient's inbox instantly.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Audience</Label>
                <Select
                  value={audience}
                  onChange={(e) => {
                    setAudience(e.target.value);
                    setToUserIds([]);
                  }}
                >
                  <option value="all">Everyone</option>
                  <option value="role">A role</option>
                  <option value="class">A class</option>
                  <option value="user">Specific people</option>
                </Select>
              </div>
              {audience === 'role' ? (
                <div className="space-y-1.5">
                  <Label>Role</Label>
                  <Select value={role} onChange={(e) => setRole(e.target.value)}>
                    <option value="teacher">Teachers</option>
                    <option value="student">Students</option>
                    <option value="parent">Parents</option>
                    <option value="accountant">Accountants</option>
                    <option value="receptionist">Receptionists</option>
                  </Select>
                </div>
              ) : null}
              {audience === 'class' ? (
                <div className="space-y-1.5">
                  <Label>Class</Label>
                  <Select value={classId} onChange={(e) => setClassId(e.target.value)}>
                    <option value="">Select class…</option>
                    {classes.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </Select>
                </div>
              ) : null}
              {audience === 'user' ? (
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Recipients</Label>
                  <select
                    multiple
                    className="min-h-24 w-full rounded-md border border-input bg-background p-2 text-sm"
                    value={toUserIds}
                    onChange={(e) =>
                      setToUserIds(Array.from(e.target.selectedOptions).map((option) => option.value))
                    }
                  >
                    {users.map((u) => (
                      <option key={u.value} value={u.value}>
                        {u.label}
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-muted-foreground">Hold Ctrl/Cmd to select multiple people.</p>
                </div>
              ) : null}
            </div>
            <div className="space-y-1.5">
              <Label>Subject</Label>
              <Input value={subject} onChange={(e) => setSubject(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Message</Label>
              <Textarea rows={5} value={body} onChange={(e) => setBody(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={send} loading={busy}>
              <MessageSquare className="h-4 w-4" /> Send
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ComplaintBoard({ complaints }: { complaints: ComplaintRow[] }) {
  const router = useRouter();
  const [editing, setEditing] = React.useState<ComplaintRow | null>(null);
  const [status, setStatus] = React.useState('in_review');
  const [response, setResponse] = React.useState('');
  const [busy, setBusy] = React.useState(false);

  const open = (complaint: ComplaintRow) => {
    setEditing(complaint);
    setStatus(complaint.status === 'open' ? 'in_review' : complaint.status);
    setResponse(complaint.response ?? '');
  };

  const submit = async () => {
    if (!editing) return;
    setBusy(true);
    const fd = new FormData();
    fd.append('id', editing._id);
    fd.append('status', status);
    fd.append('response', response);
    const result = await reviewComplaint(fd);
    setBusy(false);
    if (result.ok) {
      toast.success(result.message);
      setEditing(null);
      router.refresh();
    } else toast.error(result.message);
  };

  const columns = React.useMemo<ColumnDef<ComplaintRow, any>[]>(
    () => [
      {
        accessorKey: 'subject',
        header: 'Complaint',
        cell: ({ row }) => (
          <div className="max-w-md">
            <p className="font-medium">{row.original.subject}</p>
            <p className="line-clamp-2 text-xs text-muted-foreground">{row.original.description}</p>
          </div>
        ),
      },
      { accessorKey: 'byName', header: 'By' },
      { accessorKey: 'against', header: 'Against' },
      { accessorKey: 'status', header: 'Status', cell: ({ getValue }) => <StatusBadge status={String(getValue())} /> },
      { accessorKey: 'createdAt', header: 'Date', cell: ({ getValue }) => formatDate(String(getValue())) },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => (
          <Button size="sm" variant="outline" onClick={() => open(row.original)}>
            Review
          </Button>
        ),
      },
    ],
    []
  );

  return (
    <div className="space-y-4">
      <DataTable
        columns={columns}
        data={complaints}
        searchPlaceholder="Search complaints…"
        exportName="complaints"
        pageSize={10}
        emptyDescription="No complaints or feedback submitted yet."
      />

      <Dialog open={Boolean(editing)} onOpenChange={(value) => !value && setEditing(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing?.subject}</DialogTitle>
            <DialogDescription>{editing?.description}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="open">Open</option>
                <option value="in_review">In review</option>
                <option value="resolved">Resolved</option>
                <option value="rejected">Rejected</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Response</Label>
              <Textarea rows={4} value={response} onChange={(e) => setResponse(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button onClick={submit} loading={busy}>
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
