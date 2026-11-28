import { revalidatePath } from 'next/cache';
import { ZodError, ZodTypeAny } from 'zod';
import { Model } from 'mongoose';
import { connectDB } from './db';
import { getCurrentUser, hasPermission } from './session';
import { ActionError, assertTenantId, tenantFilter } from './tenant';
import { writeAudit } from './audit';
import type { ActionResult, Role, SessionUser } from '@/types';
import type { AdminPermission } from './constants';

/* ------------------------------------------------------------------ */
/* Form / error helpers                                                */
/* ------------------------------------------------------------------ */
export function formToObject(formData: FormData): Record<string, string> {
  const obj: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === 'string') obj[key] = value;
  }
  return obj;
}

export function zodToResult(error: ZodError): ActionResult {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.') || 'form';
    fieldErrors[key] = [...(fieldErrors[key] ?? []), issue.message];
  }
  const first = error.issues[0];
  return {
    ok: false,
    message: first ? `${first.path.join('.') || 'Input'}: ${first.message}` : 'Validation failed',
    fieldErrors,
  };
}

export function handleActionError(error: unknown): ActionResult {
  if (error instanceof ZodError) return zodToResult(error);
  if (error instanceof ActionError) return { ok: false, message: error.message };
  const anyError = error as { code?: number; message?: string; keyValue?: Record<string, unknown> };
  if (anyError?.code === 11000) {
    const field = Object.keys(anyError.keyValue ?? {})[0];
    return { ok: false, message: `Duplicate value${field ? ` for "${field}"` : ''}. Please use a unique value.` };
  }
  if (anyError?.code === 112) {
    return { ok: false, message: 'This record is referenced by other data and cannot be deleted.' };
  }
  console.error('Action error:', error);
  return { ok: false, message: anyError?.message || 'Something went wrong. Please try again.' };
}

export async function requireUser(roles?: Role[], permission?: AdminPermission): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) throw new ActionError('You must be signed in to perform this action', 401);
  if (roles && !roles.includes(user.role)) throw new ActionError('You do not have permission to do that', 403);
  if (permission && !hasPermission(user, permission)) throw new ActionError('You do not have permission for this module', 403);
  return user;
}

export function refresh() {
  revalidatePath('/', 'layout');
}

/* ------------------------------------------------------------------ */
/* Generic CRUD engine                                                 */
/* ------------------------------------------------------------------ */
interface CrudOptions {
  roles?: Role[];
  permission?: AdminPermission;
  tenant?: boolean;
  transform?: (data: Record<string, any>, user: SessionUser) => Record<string, any> | Promise<Record<string, any>>;
  beforeCreate?: (data: Record<string, any>, user: SessionUser) => Promise<void>;
  beforeUpdate?: (data: Record<string, any>, user: SessionUser, id: string) => Promise<void>;
  successMessage?: string;
  entity?: string;
  audit?: boolean;
}

function cleanForWrite(data: Record<string, any>, tenant: boolean, user: SessionUser) {
  const copy = { ...data };
  delete copy.id;
  delete copy._id;
  delete copy.__v;
  delete copy.createdAt;
  delete copy.updatedAt;
  if (tenant) {
    copy.schoolId = assertTenantId(user, copy.schoolId);
  } else {
    delete copy.schoolId;
  }
  return copy;
}

export async function crudCreate(
  model: Model<any>,
  formData: FormData,
  schema: ZodTypeAny,
  options: CrudOptions = {}
): Promise<ActionResult> {
  try {
    const user = await requireUser(options.roles, options.permission);
    const parsed = schema.safeParse(formToObject(formData));
    if (!parsed.success) return zodToResult(parsed.error);

    await connectDB();
    let data = cleanForWrite(parsed.data, options.tenant !== false, user);
    if (options.transform) data = await options.transform(data, user);
    if (options.beforeCreate) await options.beforeCreate(data, user);

    const doc = await model.create(data);
    if (options.audit !== false) {
      await writeAudit({
        user,
        action: 'CREATE',
        entity: options.entity ?? model.modelName,
        entityId: String(doc._id),
        meta: { name: doc.name ?? doc.title ?? doc.firstName ?? '' },
      });
    }
    refresh();
    return { ok: true, message: options.successMessage ?? `${options.entity ?? 'Record'} created successfully` };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function crudUpdate(
  model: Model<any>,
  formData: FormData,
  schema: ZodTypeAny,
  options: CrudOptions = {}
): Promise<ActionResult> {
  try {
    const user = await requireUser(options.roles, options.permission);
    const raw = formToObject(formData);
    const id = raw.id;
    if (!id) throw new ActionError('Record id is missing');
    delete raw.id;

    const parsed = schema.safeParse(raw);
    if (!parsed.success) return zodToResult(parsed.error);

    await connectDB();
    let data = cleanForWrite(parsed.data, options.tenant !== false, user);
    if (options.transform) data = await options.transform(data, user);
    if (options.beforeUpdate) await options.beforeUpdate(data, user, id);

    const filter = options.tenant === false ? { _id: id } : tenantFilter(user, { _id: id });
    const doc = await model.findOneAndUpdate(filter, { $set: data }, { new: true, runValidators: true });
    if (!doc) throw new ActionError('Record not found', 404);

    if (options.audit !== false) {
      await writeAudit({
        user,
        action: 'UPDATE',
        entity: options.entity ?? model.modelName,
        entityId: id,
      });
    }
    refresh();
    return { ok: true, message: options.successMessage ?? `${options.entity ?? 'Record'} updated successfully` };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function crudDelete(
  model: Model<any>,
  id: string,
  options: CrudOptions = {}
): Promise<ActionResult> {
  try {
    const user = await requireUser(options.roles, options.permission);
    if (!id) throw new ActionError('Record id is missing');
    await connectDB();
    const filter = options.tenant === false ? { _id: id } : tenantFilter(user, { _id: id });
    const doc = await model.findOneAndUpdate(filter, { $set: { isDeleted: true, deletedAt: new Date() } });
    if (!doc) throw new ActionError('Record not found', 404);
    if (options.audit !== false) {
      await writeAudit({
        user,
        action: 'DELETE',
        entity: options.entity ?? model.modelName,
        entityId: id,
      });
    }
    refresh();
    return { ok: true, message: `${options.entity ?? 'Record'} deleted` };
  } catch (error) {
    return handleActionError(error);
  }
}
