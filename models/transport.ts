import { Schema } from 'mongoose';
import { baseFields, registerModel, schemaOptions, schoolRef } from './base';

const stopSchema = new Schema(
  {
    name: { type: String, required: true },
    pickupTime: { type: String, default: '' },
    dropTime: { type: String, default: '' },
    monthlyFee: { type: Number, default: 0 },
  },
  { _id: false }
);

const routeSchema = new Schema(
  {
    schoolId: schoolRef,
    name: { type: String, required: true, trim: true },
    stops: { type: [stopSchema], default: [] },
    vehicleId: { type: Schema.Types.ObjectId, ref: 'Vehicle', default: null },
    driverName: { type: String, default: '' },
    driverPhone: { type: String, default: '' },
    monthlyFee: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
    ...baseFields,
  },
  schemaOptions
);
routeSchema.index({ schoolId: 1, name: 1 }, { unique: true });
routeSchema.index({ schoolId: 1, isDeleted: 1 });

export const Route = registerModel('Route', routeSchema);

const vehicleSchema = new Schema(
  {
    schoolId: schoolRef,
    number: { type: String, required: true, trim: true },
    model: { type: String, default: '' },
    capacity: { type: Number, default: 30 },
    driverName: { type: String, default: '' },
    driverPhone: { type: String, default: '' },
    conductorName: { type: String, default: '' },
    insuranceExpiry: { type: Date, default: null },
    status: { type: String, enum: ['active', 'maintenance', 'retired'], default: 'active' },
    ...baseFields,
  },
  schemaOptions
);
vehicleSchema.index({ schoolId: 1, number: 1 }, { unique: true });
vehicleSchema.index({ schoolId: 1, isDeleted: 1 });

export const Vehicle = registerModel('Vehicle', vehicleSchema);

const hostelRoomSchema = new Schema(
  {
    schoolId: schoolRef,
    roomNo: { type: String, required: true },
    block: { type: String, default: 'A' },
    floor: { type: Number, default: 0 },
    capacity: { type: Number, default: 4 },
    occupants: [{ type: Schema.Types.ObjectId, ref: 'Student' }],
    monthlyFee: { type: Number, default: 0 },
    warden: { type: String, default: '' },
    ...baseFields,
  },
  schemaOptions
);
hostelRoomSchema.index({ schoolId: 1, roomNo: 1 }, { unique: true });
hostelRoomSchema.index({ schoolId: 1, isDeleted: 1 });

export const HostelRoom = registerModel('HostelRoom', hostelRoomSchema);
