import { Schema } from 'mongoose';
import { baseFields, registerModel, schemaOptions, schoolRef } from './base';

/* ------------------------------------------------------------------ */
/* Academic years                                                      */
/* ------------------------------------------------------------------ */
const academicYearSchema = new Schema(
  {
    schoolId: schoolRef,
    name: { type: String, required: true, trim: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    isCurrent: { type: Boolean, default: false, index: true },
    isClosed: { type: Boolean, default: false },
    ...baseFields,
  },
  schemaOptions
);
academicYearSchema.index({ schoolId: 1, name: 1 }, { unique: true });
academicYearSchema.index({ schoolId: 1, isDeleted: 1 });

export const AcademicYear = registerModel('AcademicYear', academicYearSchema);

/* ------------------------------------------------------------------ */
/* Classes                                                             */
/* ------------------------------------------------------------------ */
const classSchema = new Schema(
  {
    schoolId: schoolRef,
    name: { type: String, required: true, trim: true },
    numericOrder: { type: Number, default: 0 },
    academicYearId: { type: Schema.Types.ObjectId, ref: 'AcademicYear', default: null },
    classTeacherId: { type: Schema.Types.ObjectId, ref: 'Teacher', default: null },
    description: { type: String, default: '' },
    ...baseFields,
  },
  schemaOptions
);
classSchema.index({ schoolId: 1, name: 1 }, { unique: true });
classSchema.index({ schoolId: 1, isDeleted: 1 });

export const Class = registerModel('Class', classSchema);

/* ------------------------------------------------------------------ */
/* Sections                                                            */
/* ------------------------------------------------------------------ */
const sectionSchema = new Schema(
  {
    schoolId: schoolRef,
    classId: { type: Schema.Types.ObjectId, ref: 'Class', required: true, index: true },
    name: { type: String, required: true, trim: true },
    capacity: { type: Number, default: 40 },
    classTeacherId: { type: Schema.Types.ObjectId, ref: 'Teacher', default: null },
    room: { type: String, default: '' },
    ...baseFields,
  },
  schemaOptions
);
sectionSchema.index({ schoolId: 1, classId: 1, name: 1 }, { unique: true });
sectionSchema.index({ schoolId: 1, isDeleted: 1 });

export const Section = registerModel('Section', sectionSchema);

/* ------------------------------------------------------------------ */
/* Subjects                                                            */
/* ------------------------------------------------------------------ */
const subjectSchema = new Schema(
  {
    schoolId: schoolRef,
    name: { type: String, required: true, trim: true },
    code: { type: String, default: '', uppercase: true },
    classIds: [{ type: Schema.Types.ObjectId, ref: 'Class' }],
    teacherIds: [{ type: Schema.Types.ObjectId, ref: 'Teacher' }],
    isElective: { type: Boolean, default: false },
    maxMarks: { type: Number, default: 100 },
    passMarks: { type: Number, default: 40 },
    ...baseFields,
  },
  schemaOptions
);
subjectSchema.index({ schoolId: 1, name: 1 }, { unique: true });
subjectSchema.index({ schoolId: 1, isDeleted: 1 });

export const Subject = registerModel('Subject', subjectSchema);

/* ------------------------------------------------------------------ */
/* Weekly timetable                                                    */
/* ------------------------------------------------------------------ */
const periodSchema = new Schema(
  {
    period: { type: Number, required: true },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    subjectId: { type: Schema.Types.ObjectId, ref: 'Subject', default: null },
    teacherId: { type: Schema.Types.ObjectId, ref: 'Teacher', default: null },
    room: { type: String, default: '' },
  },
  { _id: false }
);

const timetableSchema = new Schema(
  {
    schoolId: schoolRef,
    academicYearId: { type: Schema.Types.ObjectId, ref: 'AcademicYear', default: null },
    classId: { type: Schema.Types.ObjectId, ref: 'Class', required: true, index: true },
    sectionId: { type: Schema.Types.ObjectId, ref: 'Section', required: true, index: true },
    day: {
      type: String,
      enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
      required: true,
    },
    periods: { type: [periodSchema], default: [] },
    ...baseFields,
  },
  schemaOptions
);
timetableSchema.index({ schoolId: 1, sectionId: 1, day: 1 }, { unique: true });
timetableSchema.index({ schoolId: 1, isDeleted: 1 });

export const Timetable = registerModel('Timetable', timetableSchema);
