import { Schema } from 'mongoose';
import { baseFields, registerModel, schemaOptions, schoolRef } from './base';

/* ------------------------------------------------------------------ */
/* Students                                                            */
/* ------------------------------------------------------------------ */
const studentSchema = new Schema(
  {
    schoolId: schoolRef,
    userId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    admissionNo: { type: String, required: true, trim: true },
    rollNo: { type: String, default: '' },
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, default: '', trim: true },
    gender: { type: String, enum: ['male', 'female', 'other'], default: 'male' },
    dob: { type: Date, default: null },
    bloodGroup: { type: String, default: '' },
    photo: { type: String, default: null },
    classId: { type: Schema.Types.ObjectId, ref: 'Class', required: true, index: true },
    sectionId: { type: Schema.Types.ObjectId, ref: 'Section', default: null, index: true },
    academicYearId: { type: Schema.Types.ObjectId, ref: 'AcademicYear', default: null },
    guardian: {
      name: { type: String, default: '' },
      relation: { type: String, default: 'Father' },
      phone: { type: String, default: '' },
      email: { type: String, default: '' },
      occupation: { type: String, default: '' },
      cnic: { type: String, default: '' },
      address: { type: String, default: '' },
    },
    address: { type: String, default: '' },
    city: { type: String, default: '' },
    phone: { type: String, default: '' },
    email: { type: String, default: '', lowercase: true },
    previousSchool: { type: String, default: '' },
    previousClass: { type: String, default: '' },
    documents: [
      {
        name: { type: String, default: '' },
        url: { type: String, default: '' },
        uploadedAt: { type: Date, default: Date.now },
        _id: false,
      },
    ],
    admissionDate: { type: Date, default: Date.now },
    status: {
      type: String,
      enum: ['active', 'left', 'graduated', 'transferred', 'suspended'],
      default: 'active',
      index: true,
    },
    discountPercent: { type: Number, default: 0 },
    siblingIds: [{ type: Schema.Types.ObjectId, ref: 'Student' }],
    transportRouteId: { type: Schema.Types.ObjectId, ref: 'Route', default: null },
    hostelRoomId: { type: Schema.Types.ObjectId, ref: 'HostelRoom', default: null },
    emergencyContact: { type: String, default: '' },
    notes: { type: String, default: '' },
    ...baseFields,
  },
  schemaOptions
);
studentSchema.index({ schoolId: 1, admissionNo: 1 }, { unique: true });
studentSchema.index({ schoolId: 1, classId: 1, sectionId: 1, isDeleted: 1 });
studentSchema.index({ schoolId: 1, firstName: 1, lastName: 1 });
studentSchema.virtual('fullName').get(function fullName(this: { firstName: string; lastName?: string }) {
  return `${this.firstName} ${this.lastName || ''}`.trim();
});

export const Student = registerModel('Student', studentSchema);

/* ------------------------------------------------------------------ */
/* Teachers                                                            */
/* ------------------------------------------------------------------ */
const teacherSchema = new Schema(
  {
    schoolId: schoolRef,
    userId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    employeeId: { type: String, required: true, trim: true },
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, default: '', trim: true },
    gender: { type: String, enum: ['male', 'female', 'other'], default: 'male' },
    dob: { type: Date, default: null },
    phone: { type: String, default: '' },
    email: { type: String, default: '', lowercase: true },
    photo: { type: String, default: null },
    cnic: { type: String, default: '' },
    address: { type: String, default: '' },
    qualification: { type: String, default: '' },
    specialization: { type: String, default: '' },
    experienceYears: { type: Number, default: 0 },
    joiningDate: { type: Date, default: Date.now },
    designation: { type: String, default: 'Teacher' },
    department: { type: String, default: 'Academics' },
    subjects: [{ type: Schema.Types.ObjectId, ref: 'Subject' }],
    classes: [{ type: Schema.Types.ObjectId, ref: 'Class' }],
    salary: {
      basic: { type: Number, default: 0 },
      houseRent: { type: Number, default: 0 },
      allowances: { type: Number, default: 0 },
      deductions: { type: Number, default: 0 },
    },
    status: { type: String, enum: ['active', 'inactive', 'resigned'], default: 'active', index: true },
    notes: { type: String, default: '' },
    ...baseFields,
  },
  schemaOptions
);
teacherSchema.index({ schoolId: 1, employeeId: 1 }, { unique: true });
teacherSchema.index({ schoolId: 1, isDeleted: 1 });
teacherSchema.virtual('fullName').get(function fullName(this: { firstName: string; lastName?: string }) {
  return `${this.firstName} ${this.lastName || ''}`.trim();
});

export const Teacher = registerModel('Teacher', teacherSchema);

/* ------------------------------------------------------------------ */
/* Staff (non-teaching)                                                */
/* ------------------------------------------------------------------ */
const staffSchema = new Schema(
  {
    schoolId: schoolRef,
    userId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    employeeId: { type: String, required: true, trim: true },
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, default: '', trim: true },
    gender: { type: String, enum: ['male', 'female', 'other'], default: 'male' },
    phone: { type: String, default: '' },
    email: { type: String, default: '', lowercase: true },
    photo: { type: String, default: null },
    designation: { type: String, default: 'Staff' },
    department: { type: String, default: 'Administration' },
    qualification: { type: String, default: '' },
    joiningDate: { type: Date, default: Date.now },
    salary: {
      basic: { type: Number, default: 0 },
      allowances: { type: Number, default: 0 },
      deductions: { type: Number, default: 0 },
    },
    status: { type: String, enum: ['active', 'inactive', 'resigned'], default: 'active', index: true },
    ...baseFields,
  },
  schemaOptions
);
staffSchema.index({ schoolId: 1, employeeId: 1 }, { unique: true });
staffSchema.index({ schoolId: 1, isDeleted: 1 });

export const Staff = registerModel('Staff', staffSchema);
