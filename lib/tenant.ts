import mongoose, { Model, FilterQuery, UpdateQuery } from 'mongoose';
import { connectDB } from './db';
import type { SessionUser } from '@/types';

export class ActionError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = 'ActionError';
    this.status = status;
  }
}

/**
 * Central tenant guard.
 *
 * Every read/write in the application goes through these helpers. A school user
 * can never supply a schoolId: it is always taken from the signed JWT session.
 * Super admins may operate across tenants (only in the superadmin portal).
 */
export function tenantFilter(user: SessionUser, filter: FilterQuery<unknown> = {}): FilterQuery<unknown> {
  if (user.role === 'superadmin') return filter;
  if (!user.schoolId) throw new ActionError('No school is attached to this account', 403);
  return { ...filter, schoolId: user.schoolId };
}

export function assertTenantId(user: SessionUser, schoolId: string | null | undefined) {
  if (user.role === 'superadmin') return schoolId ?? null;
  if (!user.schoolId) throw new ActionError('No school context', 403);
  if (schoolId && String(schoolId) !== String(user.schoolId)) {
    throw new ActionError('Cross-tenant access is not allowed', 403);
  }
  return user.schoolId;
}

export async function scopedFind<T>(model: Model<T>, user: SessionUser, filter: FilterQuery<T> = {}, limit = 200) {
  await connectDB();
  return model.find(tenantFilter(user, filter) as FilterQuery<T>).limit(limit).lean();
}

export async function scopedFindOne<T>(model: Model<T>, user: SessionUser, filter: FilterQuery<T>) {
  await connectDB();
  return model.findOne(tenantFilter(user, filter) as FilterQuery<T>).lean();
}

export async function scopedFindById<T>(model: Model<T>, user: SessionUser, id: string) {
  await connectDB();
  return model.findOne(tenantFilter(user, { _id: id }) as FilterQuery<T>).lean();
}

export async function scopedCount<T>(model: Model<T>, user: SessionUser, filter: FilterQuery<T> = {}) {
  await connectDB();
  return model.countDocuments(tenantFilter(user, filter) as FilterQuery<T>);
}

export async function scopedCreate<T>(model: Model<T>, user: SessionUser, data: Record<string, unknown>) {
  await connectDB();
  const payload = { ...data, schoolId: assertTenantId(user, data.schoolId as string | undefined) };
  return model.create(payload);
}

export async function scopedUpdate<T>(
  model: Model<T>,
  user: SessionUser,
  id: string,
  update: UpdateQuery<T>
) {
  await connectDB();
  const doc = await model.findOneAndUpdate(
    tenantFilter(user, { _id: id }) as FilterQuery<T>,
    update,
    { new: true }
  );
  if (!doc) throw new ActionError('Record not found in your school', 404);
  return doc;
}

export async function scopedSoftDelete<T>(model: Model<T>, user: SessionUser, id: string) {
  return scopedUpdate(model, user, id, { $set: { isDeleted: true, deletedAt: new Date() } } as UpdateQuery<T>);
}

/** Merge helper for building safe filters (never accept schoolId from the client). */
export function cleanFilter(input: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (value === undefined || value === null || value === '') continue;
    if (key === 'schoolId') continue;
    out[key] = value;
  }
  return out;
}

export function objectIdOrThrow(id: string) {
  if (!mongoose.Types.ObjectId.isValid(id)) throw new ActionError('Invalid identifier', 400);
  return new mongoose.Types.ObjectId(id);
}
