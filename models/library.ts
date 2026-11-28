import { Schema } from 'mongoose';
import { baseFields, registerModel, schemaOptions, schoolRef } from './base';

const bookSchema = new Schema(
  {
    schoolId: schoolRef,
    title: { type: String, required: true, trim: true },
    author: { type: String, default: '' },
    isbn: { type: String, default: '' },
    category: { type: String, default: 'General' },
    publisher: { type: String, default: '' },
    copiesTotal: { type: Number, default: 1 },
    copiesAvailable: { type: Number, default: 1 },
    shelf: { type: String, default: '' },
    price: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
    ...baseFields,
  },
  schemaOptions
);
bookSchema.index({ schoolId: 1, title: 1 });
bookSchema.index({ schoolId: 1, isbn: 1 });
bookSchema.index({ schoolId: 1, isDeleted: 1 });

export const Book = registerModel('Book', bookSchema);

const bookIssueSchema = new Schema(
  {
    schoolId: schoolRef,
    bookId: { type: Schema.Types.ObjectId, ref: 'Book', required: true, index: true },
    borrowerType: { type: String, enum: ['student', 'teacher'], default: 'student' },
    studentId: { type: Schema.Types.ObjectId, ref: 'Student', default: null, index: true },
    teacherId: { type: Schema.Types.ObjectId, ref: 'Teacher', default: null, index: true },
    borrowerName: { type: String, default: '' },
    issueDate: { type: Date, default: Date.now },
    dueDate: { type: Date, required: true },
    returnDate: { type: Date, default: null },
    fine: { type: Number, default: 0 },
    status: { type: String, enum: ['issued', 'returned', 'overdue', 'lost'], default: 'issued', index: true },
    remarks: { type: String, default: '' },
    issuedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    ...baseFields,
  },
  schemaOptions
);
bookIssueSchema.index({ schoolId: 1, status: 1, dueDate: 1 });
bookIssueSchema.index({ schoolId: 1, studentId: 1 });

export const BookIssue = registerModel('BookIssue', bookIssueSchema);
