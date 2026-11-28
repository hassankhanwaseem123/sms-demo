import { requireRole } from '@/lib/session';
import { connectDB } from '@/lib/db';
import { Class, Complaint, Event, Holiday, LeaveRequest, Message, Notice, User } from '@/models';
import { PageHeader } from '@/components/ui/states';
import {
  CommunicationManager,
  type ComplaintRow,
  type LeaveRow,
  type MessageRow,
} from '@/components/admin/communication-manager';
import { plain } from '@/lib/serialize';

export const metadata = { title: 'Communication' };

export default async function CommunicationPage() {
  const user = await requireRole(['admin', 'accountant', 'receptionist']);
  await connectDB();
  if (!user.schoolId) return null;
  const schoolId = user.schoolId;

  const [notices, events, holidays, leaves, messages, complaints, classes, users] = await Promise.all([
    Notice.find({ schoolId, isDeleted: false, isPlatform: false }).populate('classId', 'name').sort({ isPinned: -1, publishedAt: -1 }).lean(),
    Event.find({ schoolId, isDeleted: false }).sort({ startDate: -1 }).lean(),
    Holiday.find({ schoolId, isDeleted: false }).sort({ startDate: -1 }).lean(),
    LeaveRequest.find({ schoolId, isDeleted: false }).sort({ createdAt: -1 }).limit(300).lean(),
    Message.find({ schoolId, isDeleted: false }).sort({ createdAt: -1 }).limit(300).lean(),
    Complaint.find({ schoolId, isDeleted: false }).sort({ createdAt: -1 }).limit(300).lean(),
    Class.find({ schoolId, isDeleted: false }).sort({ numericOrder: 1 }).lean(),
    User.find({ schoolId, isDeleted: false, isActive: true })
      .select('name email role')
      .sort({ name: 1 })
      .lean(),
  ]);

  const noticeRows = notices.map((notice) => ({
    _id: String(notice._id),
    title: notice.title,
    body: notice.body,
    audience: notice.audience,
    classId: notice.classId ? String((notice.classId as unknown as { _id?: string })?._id ?? notice.classId) : '',
    className: (notice.classId as unknown as { name?: string })?.name ?? '',
    isPinned: Boolean(notice.isPinned),
    publishedAt: new Date(notice.publishedAt).toISOString(),
    expiresAt: notice.expiresAt ? new Date(notice.expiresAt).toISOString() : '',
  }));

  const eventRows = events.map((event) => ({
    _id: String(event._id),
    title: event.title,
    description: event.description ?? '',
    type: event.type,
    startDate: new Date(event.startDate).toISOString(),
    endDate: event.endDate ? new Date(event.endDate).toISOString() : '',
    location: event.location ?? '',
    audience: event.audience,
  }));

  const holidayRows = holidays.map((holiday) => ({
    _id: String(holiday._id),
    title: holiday.title,
    description: holiday.description ?? '',
    startDate: new Date(holiday.startDate).toISOString(),
    endDate: new Date(holiday.endDate).toISOString(),
  }));

  const leaveRows: LeaveRow[] = leaves.map((leave) => ({
    _id: String(leave._id),
    requesterName: leave.requesterName,
    requesterType: leave.requesterType,
    fromDate: new Date(leave.fromDate).toISOString(),
    toDate: new Date(leave.toDate).toISOString(),
    reason: leave.reason,
    status: leave.status,
    reviewNote: leave.reviewNote ?? '',
  }));

  const messageRows: MessageRow[] = messages.map((message) => ({
    _id: String(message._id),
    fromName: message.fromName || 'Staff',
    subject: message.subject,
    body: message.body,
    audience: message.audience,
    recipients: (message.toUserIds ?? []).length,
    createdAt: new Date((message as unknown as { createdAt?: Date }).createdAt ?? Date.now()).toISOString(),
  }));

  const complaintRows: ComplaintRow[] = complaints.map((complaint) => ({
    _id: String(complaint._id),
    byName: complaint.byName || 'User',
    against: complaint.against || '—',
    subject: complaint.subject,
    description: complaint.description,
    status: complaint.status,
    response: complaint.response ?? '',
    createdAt: new Date((complaint as unknown as { createdAt?: Date }).createdAt ?? Date.now()).toISOString(),
  }));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Communication"
        description="Publish notices, manage events and holidays, review leave, send messages and handle complaints."
      />
      <CommunicationManager
        notices={plain(noticeRows)}
        events={plain(eventRows)}
        holidays={plain(holidayRows)}
        leaves={plain(leaveRows)}
        messages={plain(messageRows)}
        complaints={plain(complaintRows)}
        classes={classes.map((c) => ({ value: String(c._id), label: c.name }))}
        users={users.map((u) => ({ value: String(u._id), label: `${u.name} · ${u.role}` }))}
      />
    </div>
  );
}
