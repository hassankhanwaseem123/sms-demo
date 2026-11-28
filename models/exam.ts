import { Schema } from 'mongoose';
import { baseFields, registerModel, schemaOptions, schoolRef } from './base';

/* ------------------------------------------------------------------ */
/* Grade scales                                                        */
/* ------------------------------------------------------------------ */
const gradeRangeSchema = new Schema(
  {
    grade: { type: String, required: true },
    min: { type: Number, required: true },
    max: { type: Number, required: true },
    point: { type: Number, default: 0 },
    remark: { type: String, default: '' },
  },
  { _id: false }
);

const gradeScaleSchema = new Schema(
  {
    schoolId: schoolRef,
    name: { type: String, required: true, trim: true },
    isDefault: { type: Boolean, default: false },
    ranges: { type: [gradeRangeSchema], default: [] },
    ...baseFields,
  },
  schemaOptions
);
gradeScaleSchema.index({ schoolId: 1, name: 1 }, { unique: true });
gradeScaleSchema.index({ schoolId: 1, isDeleted: 1 });

export const GradeScale = registerModel('GradeScale', gradeScaleSchema);

/* ------------------------------------------------------------------ */
/* Exams                                                               */
/* ------------------------------------------------------------------ */
const examSchema = new Schema(
  {
    schoolId: schoolRef,
    name: { type: String, required: true, trim: true },
    type: { type: String, enum: ['monthly', 'midterm', 'final', 'quiz', 'annual'], default: 'monthly' },
    academicYearId: { type: Schema.Types.ObjectId, ref: 'AcademicYear', default: null },
    classIds: [{ type: Schema.Types.ObjectId, ref: 'Class' }],
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    status: { type: String, enum: ['scheduled', 'ongoing', 'completed', 'published'], default: 'scheduled', index: true },
    description: { type: String, default: '' },
    ...baseFields,
  },
  schemaOptions
);
examSchema.index({ schoolId: 1, isDeleted: 1 });
examSchema.index({ schoolId: 1, startDate: -1 });

export const Exam = registerModel('Exam', examSchema);

/* ------------------------------------------------------------------ */
/* Exam schedule                                                       */
/* ------------------------------------------------------------------ */
const examScheduleSchema = new Schema(
  {
    schoolId: schoolRef,
    examId: { type: Schema.Types.ObjectId, ref: 'Exam', required: true, index: true },
    classId: { type: Schema.Types.ObjectId, ref: 'Class', required: true, index: true },
    subjectId: { type: Schema.Types.ObjectId, ref: 'Subject', required: true },
    date: { type: Date, required: true },
    startTime: { type: String, default: '09:00' },
    endTime: { type: String, default: '11:00' },
    totalMarks: { type: Number, default: 100 },
    passMarks: { type: Number, default: 40 },
    room: { type: String, default: '' },
    ...baseFields,
  },
  schemaOptions
);
examScheduleSchema.index({ schoolId: 1, examId: 1, classId: 1, subjectId: 1 }, { unique: true });
examScheduleSchema.index({ schoolId: 1, isDeleted: 1 });

export const ExamSchedule = registerModel('ExamSchedule', examScheduleSchema);

/* ------------------------------------------------------------------ */
/* Marks                                                               */
/* ------------------------------------------------------------------ */
const markSchema = new Schema(
  {
    schoolId: schoolRef,
    examId: { type: Schema.Types.ObjectId, ref: 'Exam', required: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    classId: { type: Schema.Types.ObjectId, ref: 'Class', required: true, index: true },
    sectionId: { type: Schema.Types.ObjectId, ref: 'Section', default: null },
    subjectId: { type: Schema.Types.ObjectId, ref: 'Subject', required: true },
    obtained: { type: Number, default: 0 },
    total: { type: Number, default: 100 },
    grade: { type: String, default: '' },
    gradePoint: { type: Number, default: 0 },
    isAbsent: { type: Boolean, default: false },
    remarks: { type: String, default: '' },
    enteredBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    ...baseFields,
  },
  schemaOptions
);
markSchema.index({ schoolId: 1, examId: 1, studentId: 1, subjectId: 1 }, { unique: true });
markSchema.index({ schoolId: 1, classId: 1, examId: 1 });

export const Mark = registerModel('Mark', markSchema);
