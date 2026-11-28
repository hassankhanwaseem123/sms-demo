import { Schema } from 'mongoose';
import { baseFields, registerModel, schemaOptions, schoolRef } from './base';

/* ------------------------------------------------------------------ */
/* Homework / assignments                                              */
/* ------------------------------------------------------------------ */
const homeworkSchema = new Schema(
  {
    schoolId: schoolRef,
    classId: { type: Schema.Types.ObjectId, ref: 'Class', required: true, index: true },
    sectionId: { type: Schema.Types.ObjectId, ref: 'Section', default: null, index: true },
    subjectId: { type: Schema.Types.ObjectId, ref: 'Subject', required: true },
    teacherId: { type: Schema.Types.ObjectId, ref: 'Teacher', required: true, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    attachments: [{ name: String, url: String, _id: false }],
    dueDate: { type: Date, required: true, index: true },
    maxMarks: { type: Number, default: 10 },
    status: { type: String, enum: ['open', 'closed'], default: 'open' },
    ...baseFields,
  },
  schemaOptions
);
homeworkSchema.index({ schoolId: 1, classId: 1, dueDate: -1 });
homeworkSchema.index({ schoolId: 1, isDeleted: 1 });

export const Homework = registerModel('Homework', homeworkSchema);

const submissionSchema = new Schema(
  {
    schoolId: schoolRef,
    homeworkId: { type: Schema.Types.ObjectId, ref: 'Homework', required: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    files: [{ name: String, url: String, _id: false }],
    text: { type: String, default: '' },
    submittedAt: { type: Date, default: Date.now },
    marks: { type: Number, default: null },
    feedback: { type: String, default: '' },
    status: { type: String, enum: ['submitted', 'graded', 'late', 'resubmit'], default: 'submitted', index: true },
    ...baseFields,
  },
  schemaOptions
);
submissionSchema.index({ schoolId: 1, homeworkId: 1, studentId: 1 }, { unique: true });

export const Submission = registerModel('Submission', submissionSchema);

/* ------------------------------------------------------------------ */
/* Study material                                                      */
/* ------------------------------------------------------------------ */
const materialSchema = new Schema(
  {
    schoolId: schoolRef,
    classId: { type: Schema.Types.ObjectId, ref: 'Class', required: true, index: true },
    sectionId: { type: Schema.Types.ObjectId, ref: 'Section', default: null },
    subjectId: { type: Schema.Types.ObjectId, ref: 'Subject', required: true },
    teacherId: { type: Schema.Types.ObjectId, ref: 'Teacher', default: null },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    type: { type: String, enum: ['pdf', 'link', 'video', 'note'], default: 'pdf' },
    url: { type: String, required: true },
    ...baseFields,
  },
  schemaOptions
);
materialSchema.index({ schoolId: 1, classId: 1, subjectId: 1 });
materialSchema.index({ schoolId: 1, isDeleted: 1 });

export const Material = registerModel('Material', materialSchema);

/* ------------------------------------------------------------------ */
/* Notices (platform notices have schoolId = null + isPlatform)        */
/* ------------------------------------------------------------------ */
const noticeSchema = new Schema(
  {
    schoolId: { type: Schema.Types.ObjectId, ref: 'School', default: null, index: true },
    title: { type: String, required: true, trim: true },
    body: { type: String, required: true },
    audience: {
      type: String,
      enum: ['all', 'teachers', 'students', 'parents', 'class', 'platform'],
      default: 'all',
    },
    classId: { type: Schema.Types.ObjectId, ref: 'Class', default: null },
    isPinned: { type: Boolean, default: false },
    isPlatform: { type: Boolean, default: false, index: true },
    publishedAt: { type: Date, default: Date.now, index: true },
    expiresAt: { type: Date, default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    ...baseFields,
  },
  schemaOptions
);
noticeSchema.index({ schoolId: 1, publishedAt: -1 });
noticeSchema.index({ schoolId: 1, isDeleted: 1 });

export const Notice = registerModel('Notice', noticeSchema);

/* ------------------------------------------------------------------ */
/* Events & holidays                                                   */
/* ------------------------------------------------------------------ */
const eventSchema = new Schema(
  {
    schoolId: schoolRef,
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    startDate: { type: Date, required: true, index: true },
    endDate: { type: Date, default: null },
    type: { type: String, enum: ['event', 'exam', 'meeting', 'sports', 'holiday'], default: 'event' },
    location: { type: String, default: '' },
    audience: { type: String, enum: ['all', 'teachers', 'students', 'parents'], default: 'all' },
    ...baseFields,
  },
  schemaOptions
);
eventSchema.index({ schoolId: 1, startDate: 1 });

export const Event = registerModel('Event', eventSchema);

const holidaySchema = new Schema(
  {
    schoolId: schoolRef,
    title: { type: String, required: true, trim: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    description: { type: String, default: '' },
    ...baseFields,
  },
  schemaOptions
);
holidaySchema.index({ schoolId: 1, startDate: 1 });

export const Holiday = registerModel('Holiday', holidaySchema);

/* ------------------------------------------------------------------ */
/* Leave requests                                                      */
/* ------------------------------------------------------------------ */
const leaveRequestSchema = new Schema(
  {
    schoolId: schoolRef,
    requesterType: { type: String, enum: ['teacher', 'student'], required: true },
    requesterId: { type: Schema.Types.ObjectId, required: true, index: true },
    requesterName: { type: String, default: '' },
    fromDate: { type: Date, required: true },
    toDate: { type: Date, required: true },
    reason: { type: String, required: true },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending', index: true },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    reviewNote: { type: String, default: '' },
    ...baseFields,
  },
  schemaOptions
);
leaveRequestSchema.index({ schoolId: 1, status: 1, createdAt: -1 });

export const LeaveRequest = registerModel('LeaveRequest', leaveRequestSchema);

/* ------------------------------------------------------------------ */
/* In-app messages                                                     */
/* ------------------------------------------------------------------ */
const messageSchema = new Schema(
  {
    schoolId: schoolRef,
    fromUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    fromName: { type: String, default: '' },
    toUserIds: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    audience: { type: String, enum: ['user', 'class', 'role', 'all'], default: 'user' },
    subject: { type: String, required: true },
    body: { type: String, required: true },
    readBy: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    parentId: { type: Schema.Types.ObjectId, ref: 'Message', default: null },
    ...baseFields,
  },
  schemaOptions
);
messageSchema.index({ schoolId: 1, createdAt: -1 });
messageSchema.index({ schoolId: 1, toUserIds: 1 });

export const Message = registerModel('Message', messageSchema);

/* ------------------------------------------------------------------ */
/* Complaints / feedback                                               */
/* ------------------------------------------------------------------ */
const complaintSchema = new Schema(
  {
    schoolId: schoolRef,
    byUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    byName: { type: String, default: '' },
    against: { type: String, default: '' },
    subject: { type: String, required: true },
    description: { type: String, required: true },
    status: { type: String, enum: ['open', 'in_review', 'resolved', 'rejected'], default: 'open', index: true },
    response: { type: String, default: '' },
    resolvedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    ...baseFields,
  },
  schemaOptions
);
complaintSchema.index({ schoolId: 1, status: 1, createdAt: -1 });

export const Complaint = registerModel('Complaint', complaintSchema);
