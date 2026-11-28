'use server';

import bcrypt from 'bcryptjs';
import { revalidatePath } from 'next/cache';
import { connectDB } from '@/lib/db';
import {
  crudCreate,
  crudUpdate,
  crudDelete,
  requireUser,
  handleActionError,
  formToObject,
  zodToResult,
} from '@/lib/crud';
import { ActionError } from '@/lib/tenant';
import {
  homeworkSchema,
  submissionSchema,
  gradeSubmissionSchema,
  materialSchema,
  noticeSchema,
  eventSchema,
  holidaySchema,
  leaveRequestSchema,
  messageSchema,
  complaintSchema,
  complaintReviewSchema,
  changePasswordSchema,
} from '@/lib/validations';
import { writeAudit } from '@/lib/audit';
import {
  Homework,
  Submission,
  Material,
  Notice,
  Event,
  Holiday,
  LeaveRequest,
  Message,
  Complaint,
  Student,
  Teacher,
  User,
} from '@/models';
import type { ActionResult } from '@/types';

/* ------------------------------------------------------------------ */
/* Homework                                                            */
/* ------------------------------------------------------------------ */
export async function createHomework(formData: FormData): Promise<ActionResult> {
  try {
    const user = await requireUser(['admin', 'teacher']);
    const raw = formToObject(formData);
    const parsed = homeworkSchema.safeParse(raw);
    if (!parsed.success) return zodToResult(parsed.error);
    if (!user.schoolId) throw new ActionError('No school context');
    await connectDB();

    const data = parsed.data;
    const teacherId = user.role === 'teacher' ? user.teacherId : data.teacherId;
    if (!teacherId) throw new ActionError('Select the teacher assigning this homework');

    await Homework.create({
      schoolId: user.schoolId,
      classId: data.classId,
      sectionId: data.sectionId || null,
      subjectId: data.subjectId,
      teacherId,
      title: data.title,
      description: data.description,
      dueDate: data.dueDate,
      maxMarks: data.maxMarks,
      status: data.status,
      attachments: data.attachmentUrl ? [{ name: data.attachmentName || 'Attachment', url: data.attachmentUrl }] : [],
    });

    revalidatePath('/', 'layout');
    return { ok: true, message: 'Homework posted successfully' };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function updateHomework(formData: FormData): Promise<ActionResult> {
  try {
    const user = await requireUser(['admin', 'teacher']);
    const raw = formToObject(formData);
    const id = raw.id;
    delete raw.id;
    const parsed = homeworkSchema.safeParse(raw);
    if (!parsed.success) return zodToResult(parsed.error);
    if (!id) throw new ActionError('Homework id missing');
    await connectDB();

    const existing = await Homework.findOne({ _id: id, schoolId: user.schoolId });
    if (!existing) throw new ActionError('Homework not found', 404);
    if (user.role === 'teacher' && String(existing.teacherId) !== user.teacherId) {
      throw new ActionError('You can only edit your own homework', 403);
    }

    const data = parsed.data;
    await Homework.updateOne(
      { _id: id },
      {
        $set: {
          classId: data.classId,
          sectionId: data.sectionId || null,
          subjectId: data.subjectId,
          title: data.title,
          description: data.description,
          dueDate: data.dueDate,
          maxMarks: data.maxMarks,
          status: data.status,
          attachments: data.attachmentUrl ? [{ name: data.attachmentName || 'Attachment', url: data.attachmentUrl }] : [],
        },
      }
    );
    revalidatePath('/', 'layout');
    return { ok: true, message: 'Homework updated' };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function deleteHomework(id: string): Promise<ActionResult> {
  try {
    const user = await requireUser(['admin', 'teacher']);
    await connectDB();
    const filter: Record<string, unknown> = { _id: id, schoolId: user.schoolId };
    if (user.role === 'teacher') filter.teacherId = user.teacherId;
    const homework = await Homework.findOneAndUpdate(filter, { $set: { isDeleted: true, deletedAt: new Date() } });
    if (!homework) throw new ActionError('Homework not found', 404);
    revalidatePath('/', 'layout');
    return { ok: true, message: 'Homework removed' };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function submitHomework(formData: FormData): Promise<ActionResult> {
  try {
    const user = await requireUser(['student', 'parent']);
    if (!user.studentId || !user.schoolId) throw new ActionError('Student profile missing', 403);
    const parsed = submissionSchema.safeParse(formToObject(formData));
    if (!parsed.success) return zodToResult(parsed.error);
    await connectDB();

    const homework = await Homework.findOne({
      _id: parsed.data.homeworkId,
      schoolId: user.schoolId,
      isDeleted: false,
    }).lean();
    if (!homework) throw new ActionError('Homework not found', 404);
    const student = await Student.findOne({ _id: user.studentId, schoolId: user.schoolId }).lean();
    if (!student) throw new ActionError('Student not found', 404);
    if (String(homework.classId) !== String(student.classId)) {
      throw new ActionError('This homework is not assigned to your class', 403);
    }
    if (homework.status === 'closed') throw new ActionError('This homework is closed for submissions');

    const isLate = new Date() > new Date(homework.dueDate);
    await Submission.findOneAndUpdate(
      { schoolId: user.schoolId, homeworkId: parsed.data.homeworkId, studentId: user.studentId },
      {
        $set: {
          text: parsed.data.text,
          files: parsed.data.fileUrl ? [{ name: parsed.data.fileName || 'Submission', url: parsed.data.fileUrl }] : [],
          submittedAt: new Date(),
          status: isLate ? 'late' : 'submitted',
          marks: null,
          feedback: '',
          isDeleted: false,
          deletedAt: null,
        },
      },
      { upsert: true, new: true }
    );

    revalidatePath('/', 'layout');
    return { ok: true, message: isLate ? 'Submitted (marked late)' : 'Homework submitted successfully' };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function gradeSubmission(formData: FormData): Promise<ActionResult> {
  try {
    const user = await requireUser(['admin', 'teacher']);
    const parsed = gradeSubmissionSchema.safeParse(formToObject(formData));
    if (!parsed.success) return zodToResult(parsed.error);
    await connectDB();

    const submission = await Submission.findOne({
      _id: parsed.data.submissionId,
      schoolId: user.schoolId,
    }).lean();
    if (!submission) throw new ActionError('Submission not found', 404);

    const homework = await Homework.findOne({ _id: submission.homeworkId, schoolId: user.schoolId }).lean();
    if (!homework) throw new ActionError('Homework not found', 404);
    if (user.role === 'teacher' && String(homework.teacherId) !== user.teacherId) {
      throw new ActionError('You can only grade your own homework', 403);
    }
    if (parsed.data.marks > (homework.maxMarks ?? 0)) {
      throw new ActionError(`Marks cannot exceed ${homework.maxMarks}`);
    }

    await Submission.updateOne(
      { _id: submission._id },
      { $set: { marks: parsed.data.marks, feedback: parsed.data.feedback, status: 'graded' } }
    );
    revalidatePath('/', 'layout');
    return { ok: true, message: 'Submission graded' };
  } catch (error) {
    return handleActionError(error);
  }
}

/* ------------------------------------------------------------------ */
/* Study material                                                      */
/* ------------------------------------------------------------------ */
export async function createMaterial(formData: FormData): Promise<ActionResult> {
  try {
    const user = await requireUser(['admin', 'teacher']);
    const parsed = materialSchema.safeParse(formToObject(formData));
    if (!parsed.success) return zodToResult(parsed.error);
    if (!user.schoolId) throw new ActionError('No school context');
    await connectDB();
    const teacherId = user.role === 'teacher' ? user.teacherId : parsed.data.teacherId;
    await Material.create({
      schoolId: user.schoolId,
      classId: parsed.data.classId,
      sectionId: parsed.data.sectionId || null,
      subjectId: parsed.data.subjectId,
      teacherId: teacherId ?? null,
      title: parsed.data.title,
      description: parsed.data.description,
      type: parsed.data.type,
      url: parsed.data.url,
    });
    revalidatePath('/', 'layout');
    return { ok: true, message: 'Study material uploaded' };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function updateMaterial(formData: FormData): Promise<ActionResult> {
  return crudUpdate(Material, formData, materialSchema, {
    roles: ['admin'],
    permission: 'academics',
    entity: 'Study material',
  });
}

export async function deleteMaterial(id: string): Promise<ActionResult> {
  try {
    const user = await requireUser(['admin', 'teacher']);
    await connectDB();
    const filter: Record<string, unknown> = { _id: id, schoolId: user.schoolId };
    if (user.role === 'teacher') filter.teacherId = user.teacherId;
    const material = await Material.findOneAndUpdate(filter, { $set: { isDeleted: true, deletedAt: new Date() } });
    if (!material) throw new ActionError('Material not found', 404);
    revalidatePath('/', 'layout');
    return { ok: true, message: 'Material removed' };
  } catch (error) {
    return handleActionError(error);
  }
}

/* ------------------------------------------------------------------ */
/* Notices, events, holidays                                           */
/* ------------------------------------------------------------------ */
export async function createNotice(formData: FormData): Promise<ActionResult> {
  try {
    const user = await requireUser(['admin', 'teacher']);
    const parsed = noticeSchema.safeParse(formToObject(formData));
    if (!parsed.success) return zodToResult(parsed.error);
    if (!user.schoolId) throw new ActionError('No school context');
    await connectDB();
    await Notice.create({
      schoolId: user.schoolId,
      ...parsed.data,
      classId: parsed.data.classId || null,
      isPlatform: false,
      publishedAt: new Date(),
      createdBy: user.id,
    });
    revalidatePath('/', 'layout');
    return { ok: true, message: 'Notice published' };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function updateNotice(formData: FormData): Promise<ActionResult> {
  return crudUpdate(Notice, formData, noticeSchema, {
    roles: ['admin'],
    permission: 'communication',
    entity: 'Notice',
    transform: (data) => ({ ...data, classId: data.classId || null }),
  });
}

export async function deleteNotice(id: string): Promise<ActionResult> {
  return crudDelete(Notice, id, {
    roles: ['admin'],
    permission: 'communication',
    entity: 'Notice',
  });
}

export async function createEvent(formData: FormData): Promise<ActionResult> {
  return crudCreate(Event, formData, eventSchema, {
    roles: ['admin'],
    permission: 'communication',
    entity: 'Event',
  });
}

export async function updateEvent(formData: FormData): Promise<ActionResult> {
  return crudUpdate(Event, formData, eventSchema, {
    roles: ['admin'],
    permission: 'communication',
    entity: 'Event',
  });
}

export async function deleteEvent(id: string): Promise<ActionResult> {
  return crudDelete(Event, id, { roles: ['admin'], permission: 'communication', entity: 'Event' });
}

export async function createHoliday(formData: FormData): Promise<ActionResult> {
  return crudCreate(Holiday, formData, holidaySchema, {
    roles: ['admin'],
    permission: 'communication',
    entity: 'Holiday',
  });
}

export async function updateHoliday(formData: FormData): Promise<ActionResult> {
  return crudUpdate(Holiday, formData, holidaySchema, {
    roles: ['admin'],
    permission: 'communication',
    entity: 'Holiday',
  });
}

export async function deleteHoliday(id: string): Promise<ActionResult> {
  return crudDelete(Holiday, id, { roles: ['admin'], permission: 'communication', entity: 'Holiday' });
}

/* ------------------------------------------------------------------ */
/* Leave                                                               */
/* ------------------------------------------------------------------ */
export async function applyLeave(formData: FormData): Promise<ActionResult> {
  try {
    const user = await requireUser(['teacher', 'student', 'parent']);
    if (!user.schoolId) throw new ActionError('No school context');
    const parsed = leaveRequestSchema.safeParse(formToObject(formData));
    if (!parsed.success) return zodToResult(parsed.error);
    if (new Date(parsed.data.toDate) < new Date(parsed.data.fromDate)) {
      throw new ActionError('End date cannot be before the start date');
    }
    await connectDB();

    const isTeacher = user.role === 'teacher';
    const requesterId = isTeacher ? user.teacherId : user.studentId;
    if (!requesterId) throw new ActionError('Profile not linked to this account', 403);

    let requesterName = user.name;
    if (isTeacher) {
      const teacher = await Teacher.findById(requesterId).lean();
      if (teacher) requesterName = `${teacher.firstName} ${teacher.lastName ?? ''}`.trim();
    } else {
      const student = await Student.findById(requesterId).lean();
      if (student) requesterName = `${student.firstName} ${student.lastName ?? ''}`.trim();
    }

    await LeaveRequest.create({
      schoolId: user.schoolId,
      requesterType: isTeacher ? 'teacher' : 'student',
      requesterId,
      requesterName,
      fromDate: parsed.data.fromDate,
      toDate: parsed.data.toDate,
      reason: parsed.data.reason,
      status: 'pending',
    });
    revalidatePath('/', 'layout');
    return { ok: true, message: 'Leave request submitted for approval' };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function reviewLeave(id: string, status: 'approved' | 'rejected', note = ''): Promise<ActionResult> {
  try {
    const user = await requireUser(['admin'], 'communication');
    await connectDB();
    const leave = await LeaveRequest.findOneAndUpdate(
      { _id: id, schoolId: user.schoolId },
      { $set: { status, reviewNote: note, reviewedBy: user.id } },
      { new: true }
    );
    if (!leave) throw new ActionError('Leave request not found', 404);
    revalidatePath('/', 'layout');
    return { ok: true, message: `Leave ${status}` };
  } catch (error) {
    return handleActionError(error);
  }
}

/* ------------------------------------------------------------------ */
/* Messaging & complaints                                              */
/* ------------------------------------------------------------------ */
export async function sendMessage(formData: FormData): Promise<ActionResult> {
  try {
    const user = await requireUser(['admin', 'teacher', 'accountant', 'receptionist']);
    if (!user.schoolId) throw new ActionError('No school context');
    const parsed = messageSchema.safeParse(formToObject(formData));
    if (!parsed.success) return zodToResult(parsed.error);
    await connectDB();

    let recipientIds: string[] = parsed.data.toUserIds;
    if (parsed.data.audience === 'class' && parsed.data.classId) {
      const students = await Student.find({
        schoolId: user.schoolId,
        classId: parsed.data.classId,
        isDeleted: false,
        userId: { $ne: null },
      })
        .select('userId')
        .lean();
      recipientIds = students.map((s) => String(s.userId));
    } else if (parsed.data.audience === 'role' && parsed.data.role) {
      const users = await User.find({ schoolId: user.schoolId, role: parsed.data.role, isDeleted: false })
        .select('_id')
        .lean();
      recipientIds = users.map((u) => String(u._id));
    } else if (parsed.data.audience === 'all') {
      const users = await User.find({ schoolId: user.schoolId, isDeleted: false, isActive: true })
        .select('_id')
        .lean();
      recipientIds = users.map((u) => String(u._id));
    }

    if (!recipientIds.length) throw new ActionError('No recipients matched this audience');

    await Message.create({
      schoolId: user.schoolId,
      fromUserId: user.id,
      fromName: user.name,
      toUserIds: recipientIds,
      audience: parsed.data.audience,
      subject: parsed.data.subject,
      body: parsed.data.body,
    });
    revalidatePath('/', 'layout');
    return { ok: true, message: `Message sent to ${recipientIds.length} recipient(s)` };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function markMessageRead(messageId: string): Promise<ActionResult> {
  try {
    const user = await requireUser();
    await connectDB();
    await Message.updateOne(
      { _id: messageId, schoolId: user.schoolId, toUserIds: user.id },
      { $addToSet: { readBy: user.id } }
    );
    return { ok: true, message: 'Marked as read' };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function createComplaint(formData: FormData): Promise<ActionResult> {
  try {
    const user = await requireUser(['student', 'parent', 'teacher']);
    if (!user.schoolId) throw new ActionError('No school context');
    const parsed = complaintSchema.safeParse(formToObject(formData));
    if (!parsed.success) return zodToResult(parsed.error);
    await connectDB();
    await Complaint.create({
      schoolId: user.schoolId,
      byUserId: user.id,
      byName: user.name,
      against: parsed.data.against,
      subject: parsed.data.subject,
      description: parsed.data.description,
      status: 'open',
    });
    revalidatePath('/', 'layout');
    return { ok: true, message: 'Feedback submitted. The school will review it.' };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function reviewComplaint(formData: FormData): Promise<ActionResult> {
  try {
    const user = await requireUser(['admin'], 'communication');
    const parsed = complaintReviewSchema.safeParse(formToObject(formData));
    if (!parsed.success) return zodToResult(parsed.error);
    await connectDB();
    const complaint = await Complaint.findOneAndUpdate(
      { _id: parsed.data.id, schoolId: user.schoolId },
      {
        $set: {
          status: parsed.data.status,
          response: parsed.data.response,
          resolvedBy: parsed.data.status === 'resolved' ? user.id : null,
        },
      },
      { new: true }
    );
    if (!complaint) throw new ActionError('Complaint not found', 404);
    revalidatePath('/', 'layout');
    return { ok: true, message: 'Complaint updated' };
  } catch (error) {
    return handleActionError(error);
  }
}

/* ------------------------------------------------------------------ */
/* Password & self profile                                             */
/* ------------------------------------------------------------------ */
export async function changePassword(formData: FormData): Promise<ActionResult> {
  try {
    const sessionUser = await requireUser();
    const parsed = changePasswordSchema.safeParse(formToObject(formData));
    if (!parsed.success) return zodToResult(parsed.error);
    await connectDB();
    const user = await User.findById(sessionUser.id).select('+passwordHash');
    if (!user) throw new ActionError('Account not found', 404);
    const valid = await bcrypt.compare(parsed.data.currentPassword, user.passwordHash);
    if (!valid) return { ok: false, message: 'Current password is incorrect', fieldErrors: { currentPassword: ['Incorrect password'] } };
    user.passwordHash = await bcrypt.hash(parsed.data.newPassword, 12);
    user.mustChangePassword = false;
    await user.save();
    await writeAudit({ user: sessionUser, action: 'CHANGE_PASSWORD', entity: 'User', entityId: sessionUser.id });
    return { ok: true, message: 'Password changed successfully' };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function updateOwnProfile(formData: FormData): Promise<ActionResult> {
  try {
    const sessionUser = await requireUser();
    const raw = formToObject(formData);
    const name = (raw.name || '').trim();
    if (!name) throw new ActionError('Name is required');
    await connectDB();
    await User.updateOne(
      { _id: sessionUser.id },
      { $set: { name, phone: raw.phone ?? '', avatar: raw.avatar || null } }
    );
    if (sessionUser.teacherId) {
      await Teacher.updateOne(
        { _id: sessionUser.teacherId },
        { $set: { phone: raw.phone ?? '', photo: raw.avatar || null } }
      );
    }
    if (sessionUser.studentId) {
      await Student.updateOne(
        { _id: sessionUser.studentId },
        { $set: { phone: raw.phone ?? '', photo: raw.avatar || null } }
      );
    }
    revalidatePath('/', 'layout');
    return { ok: true, message: 'Profile updated' };
  } catch (error) {
    return handleActionError(error);
  }
}
