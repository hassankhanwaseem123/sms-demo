import { Schema } from 'mongoose';
import { baseFields, registerModel, schemaOptions, schoolRef } from './base';

const studentAttendanceRecord = new Schema(
  {
    studentId: { type: Schema.Types.ObjectId, ref: 'Student', required: true },
    status: { type: String, enum: ['present', 'absent', 'late', 'leave'], default: 'present' },
    remarks: { type: String, default: '' },
  },
  { _id: false }
);

const attendanceSchema = new Schema(
  {
    schoolId: schoolRef,
    date: { type: Date, required: true, index: true },
    classId: { type: Schema.Types.ObjectId, ref: 'Class', required: true, index: true },
    sectionId: { type: Schema.Types.ObjectId, ref: 'Section', required: true, index: true },
    records: { type: [studentAttendanceRecord], default: [] },
    markedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    locked: { type: Boolean, default: false },
    ...baseFields,
  },
  schemaOptions
);
attendanceSchema.index({ schoolId: 1, date: 1, sectionId: 1 }, { unique: true });
attendanceSchema.index({ schoolId: 1, classId: 1, date: -1 });

export const Attendance = registerModel('Attendance', attendanceSchema);

const teacherAttendanceRecord = new Schema(
  {
    teacherId: { type: Schema.Types.ObjectId, ref: 'Teacher', required: true },
    status: { type: String, enum: ['present', 'absent', 'late', 'leave'], default: 'present' },
    checkIn: { type: String, default: '' },
    checkOut: { type: String, default: '' },
    remarks: { type: String, default: '' },
  },
  { _id: false }
);

const teacherAttendanceSchema = new Schema(
  {
    schoolId: schoolRef,
    date: { type: Date, required: true, index: true },
    records: { type: [teacherAttendanceRecord], default: [] },
    markedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    ...baseFields,
  },
  schemaOptions
);
teacherAttendanceSchema.index({ schoolId: 1, date: 1 }, { unique: true });

export const TeacherAttendance = registerModel('TeacherAttendance', teacherAttendanceSchema);
