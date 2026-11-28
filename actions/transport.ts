'use server';

import { revalidatePath } from 'next/cache';
import { connectDB } from '@/lib/db';
import { requireUser, handleActionError, crudCreate, crudUpdate, crudDelete } from '@/lib/crud';
import { ActionError } from '@/lib/tenant';
import { routeSchema, vehicleSchema, hostelRoomSchema } from '@/lib/validations';
import { Route, Vehicle, HostelRoom, Student } from '@/models';
import type { ActionResult } from '@/types';

export async function createRoute(formData: FormData): Promise<ActionResult> {
  return crudCreate(Route, formData, routeSchema, {
    roles: ['admin'],
    permission: 'transport',
    entity: 'Transport route',
    transform: (data) => ({ ...data, vehicleId: data.vehicleId || null }),
  });
}

export async function updateRoute(formData: FormData): Promise<ActionResult> {
  return crudUpdate(Route, formData, routeSchema, {
    roles: ['admin'],
    permission: 'transport',
    entity: 'Transport route',
    transform: (data) => ({ ...data, vehicleId: data.vehicleId || null }),
  });
}

export async function deleteRoute(id: string): Promise<ActionResult> {
  try {
    const user = await requireUser(['admin'], 'transport');
    await connectDB();
    const assigned = await Student.countDocuments({ schoolId: user.schoolId, transportRouteId: id, isDeleted: false });
    if (assigned > 0) throw new ActionError(`${assigned} student(s) are assigned to this route. Reassign them first.`);
    return crudDelete(Route, id, { roles: ['admin'], permission: 'transport', entity: 'Transport route' });
  } catch (error) {
    return handleActionError(error);
  }
}

export async function createVehicle(formData: FormData): Promise<ActionResult> {
  return crudCreate(Vehicle, formData, vehicleSchema, {
    roles: ['admin'],
    permission: 'transport',
    entity: 'Vehicle',
  });
}

export async function updateVehicle(formData: FormData): Promise<ActionResult> {
  return crudUpdate(Vehicle, formData, vehicleSchema, {
    roles: ['admin'],
    permission: 'transport',
    entity: 'Vehicle',
  });
}

export async function deleteVehicle(id: string): Promise<ActionResult> {
  return crudDelete(Vehicle, id, { roles: ['admin'], permission: 'transport', entity: 'Vehicle' });
}

export async function createHostelRoom(formData: FormData): Promise<ActionResult> {
  return crudCreate(HostelRoom, formData, hostelRoomSchema, {
    roles: ['admin'],
    permission: 'transport',
    entity: 'Hostel room',
  });
}

export async function updateHostelRoom(formData: FormData): Promise<ActionResult> {
  return crudUpdate(HostelRoom, formData, hostelRoomSchema, {
    roles: ['admin'],
    permission: 'transport',
    entity: 'Hostel room',
  });
}

export async function deleteHostelRoom(id: string): Promise<ActionResult> {
  try {
    const user = await requireUser(['admin'], 'transport');
    await connectDB();
    const room = await HostelRoom.findOne({ _id: id, schoolId: user.schoolId }).lean();
    if (room?.occupants?.length) throw new ActionError('This room has occupants. Vacate it first.');
    return crudDelete(HostelRoom, id, { roles: ['admin'], permission: 'transport', entity: 'Hostel room' });
  } catch (error) {
    return handleActionError(error);
  }
}

export async function allocateHostelRoom(
  roomId: string,
  studentId: string,
  action: 'add' | 'remove'
): Promise<ActionResult> {
  try {
    const user = await requireUser(['admin'], 'transport');
    await connectDB();
    const room = await HostelRoom.findOne({ _id: roomId, schoolId: user.schoolId });
    if (!room) throw new ActionError('Room not found', 404);

    if (action === 'add') {
      if ((room.occupants ?? []).length >= (room.capacity ?? 0)) throw new ActionError('Room is at full capacity');
      const student = await Student.findOne({ _id: studentId, schoolId: user.schoolId, isDeleted: false }).lean();
      if (!student) throw new ActionError('Student not found');
      if (student.hostelRoomId && String(student.hostelRoomId) !== roomId) {
        throw new ActionError('Student is already allocated to another room');
      }
      await HostelRoom.updateOne({ _id: roomId }, { $addToSet: { occupants: studentId } });
      await Student.updateOne({ _id: studentId }, { $set: { hostelRoomId: roomId } });
    } else {
      await HostelRoom.updateOne({ _id: roomId }, { $pull: { occupants: studentId } });
      await Student.updateOne({ _id: studentId, hostelRoomId: roomId }, { $set: { hostelRoomId: null } });
    }

    revalidatePath('/', 'layout');
    return { ok: true, message: action === 'add' ? 'Student allocated to room' : 'Student removed from room' };
  } catch (error) {
    return handleActionError(error);
  }
}
