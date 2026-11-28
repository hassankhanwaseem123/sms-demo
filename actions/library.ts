'use server';

import { revalidatePath } from 'next/cache';
import { connectDB } from '@/lib/db';
import { requireUser, handleActionError, formToObject, zodToResult, crudCreate, crudUpdate, crudDelete } from '@/lib/crud';
import { ActionError } from '@/lib/tenant';
import { bookSchema, bookIssueSchema } from '@/lib/validations';
import { Book, BookIssue, Student, Teacher } from '@/models';
import type { ActionResult } from '@/types';

export async function createBook(formData: FormData): Promise<ActionResult> {
  return crudCreate(Book, formData, bookSchema, {
    roles: ['admin'],
    permission: 'library',
    entity: 'Book',
    transform: (data) => ({ ...data, copiesAvailable: data.copiesTotal }),
  });
}

export async function updateBook(formData: FormData): Promise<ActionResult> {
  try {
    const user = await requireUser(['admin'], 'library');
    const raw = formToObject(formData);
    const id = raw.id;
    delete raw.id;
    const parsed = bookSchema.safeParse(raw);
    if (!parsed.success) return zodToResult(parsed.error);
    if (!id) throw new ActionError('Book id missing');
    await connectDB();

    const book = await Book.findOne({ _id: id, schoolId: user.schoolId });
    if (!book) throw new ActionError('Book not found', 404);
    const issued = Math.max(0, (book.copiesTotal ?? 0) - (book.copiesAvailable ?? 0));
    if (parsed.data.copiesTotal < issued) {
      throw new ActionError(`There are ${issued} copies currently issued. Total cannot be lower.`);
    }
    await Book.updateOne(
      { _id: id },
      {
        $set: {
          ...parsed.data,
          copiesAvailable: parsed.data.copiesTotal - issued,
        },
      },
      { runValidators: true }
    );
    revalidatePath('/', 'layout');
    return { ok: true, message: 'Book updated successfully' };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function deleteBook(id: string): Promise<ActionResult> {
  try {
    const user = await requireUser(['admin'], 'library');
    await connectDB();
    const active = await BookIssue.exists({ bookId: id, schoolId: user.schoolId, status: 'issued' });
    if (active) throw new ActionError('This book has copies on loan. Collect them first.');
    return crudDelete(Book, id, { roles: ['admin'], permission: 'library', entity: 'Book' });
  } catch (error) {
    return handleActionError(error);
  }
}

export async function issueBook(formData: FormData): Promise<ActionResult> {
  try {
    const user = await requireUser(['admin'], 'library');
    if (!user.schoolId) throw new ActionError('No school context');
    const parsed = bookIssueSchema.safeParse(formToObject(formData));
    if (!parsed.success) return zodToResult(parsed.error);
    await connectDB();
    const data = parsed.data;

    const book = await Book.findOne({ _id: data.bookId, schoolId: user.schoolId, isDeleted: false });
    if (!book) throw new ActionError('Book not found', 404);
    if ((book.copiesAvailable ?? 0) <= 0) throw new ActionError('No copies available right now');

    let borrowerName = '';
    if (data.borrowerType === 'student') {
      const student = await Student.findOne({ _id: data.borrowerId, schoolId: user.schoolId, isDeleted: false }).lean();
      if (!student) throw new ActionError('Student not found');
      borrowerName = `${student.firstName} ${student.lastName ?? ''}`.trim();
      const active = await BookIssue.exists({
        bookId: data.bookId,
        studentId: data.borrowerId,
        status: 'issued',
      });
      if (active) throw new ActionError('This student already has a copy of this book');
    } else {
      const teacher = await Teacher.findOne({ _id: data.borrowerId, schoolId: user.schoolId, isDeleted: false }).lean();
      if (!teacher) throw new ActionError('Teacher not found');
      borrowerName = `${teacher.firstName} ${teacher.lastName ?? ''}`.trim();
    }

    await BookIssue.create({
      schoolId: user.schoolId,
      bookId: data.bookId,
      borrowerType: data.borrowerType,
      studentId: data.borrowerType === 'student' ? data.borrowerId : null,
      teacherId: data.borrowerType === 'teacher' ? data.borrowerId : null,
      borrowerName,
      issueDate: new Date(),
      dueDate: data.dueDate,
      status: 'issued',
      remarks: data.remarks,
      issuedBy: user.id,
    });
    await Book.updateOne({ _id: data.bookId }, { $inc: { copiesAvailable: -1 } });

    revalidatePath('/', 'layout');
    return { ok: true, message: `"${book.title}" issued to ${borrowerName}` };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function returnBook(issueId: string): Promise<ActionResult> {
  try {
    const user = await requireUser(['admin'], 'library');
    await connectDB();
    const issue = await BookIssue.findOne({ _id: issueId, schoolId: user.schoolId });
    if (!issue) throw new ActionError('Issue record not found', 404);
    if (issue.status === 'returned') throw new ActionError('This book is already returned');

    const now = new Date();
    const due = new Date(issue.dueDate);
    const lateDays = Math.max(0, Math.floor((now.getTime() - due.getTime()) / 86400000));
    const fine = lateDays * 10;

    issue.returnDate = now;
    issue.status = 'returned';
    issue.fine = fine;
    await issue.save();
    await Book.updateOne({ _id: issue.bookId }, { $inc: { copiesAvailable: 1 } });

    revalidatePath('/', 'layout');
    return {
      ok: true,
      message: fine > 0 ? `Book returned · fine ${fine} (${lateDays} late day(s))` : 'Book returned on time',
    };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function markBookLost(issueId: string): Promise<ActionResult> {
  try {
    const user = await requireUser(['admin'], 'library');
    await connectDB();
    const issue = await BookIssue.findOneAndUpdate(
      { _id: issueId, schoolId: user.schoolId, status: 'issued' },
      { $set: { status: 'lost' } },
      { new: true }
    );
    if (!issue) throw new ActionError('Issue record not found', 404);
    revalidatePath('/', 'layout');
    return { ok: true, message: 'Marked as lost' };
  } catch (error) {
    return handleActionError(error);
  }
}
