'use server';

import { revalidatePath } from 'next/cache';
import { connectDB } from '@/lib/db';
import { requireUser, handleActionError, formToObject, zodToResult } from '@/lib/crud';
import { ActionError } from '@/lib/tenant';
import { userSchema } from '@/lib/validations';
import { createLoginAccount, hashPassword, resetAccountPassword } from '@/lib/accounts';
import { writeAudit } from '@/lib/audit';
import { User } from '@/models';
import type { ActionResult } from '@/types';

const ALLOWED_ROLES = ['admin', 'accountant', 'receptionist'];

export async function createUser(formData: FormData): Promise<ActionResult> {
  try {
    const admin = await requireUser(['admin'], 'users');
    if (!admin.schoolId) throw new ActionError('No school context');
    const parsed = userSchema.safeParse(formToObject(formData));
    if (!parsed.success) return zodToResult(parsed.error);
    if (!ALLOWED_ROLES.includes(parsed.data.role)) {
      throw new ActionError('Only admin, accountant and receptionist accounts can be created here');
    }
    await connectDB();
    if (await User.exists({ email: parsed.data.email })) {
      throw new ActionError('An account with this email already exists');
    }

    const account = await createLoginAccount({
      name: parsed.data.name,
      email: parsed.data.email,
      password: parsed.data.password || undefined,
      role: parsed.data.role,
      schoolId: admin.schoolId,
      permissions: parsed.data.permissions,
      createdBy: admin.id,
    });
    await User.updateOne(
      { _id: account.user._id },
      { $set: { phone: parsed.data.phone ?? '', isActive: parsed.data.isActive !== false } }
    );

    await writeAudit({
      user: admin,
      action: 'CREATE_USER',
      entity: 'User',
      entityId: String(account.user._id),
      meta: { role: parsed.data.role },
    });
    revalidatePath('/', 'layout');
    return {
      ok: true,
      message: `Account created. Login: ${parsed.data.email} / ${account.password}`,
      data: { password: account.password },
    };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function updateUser(formData: FormData): Promise<ActionResult> {
  try {
    const admin = await requireUser(['admin'], 'users');
    const raw = formToObject(formData);
    const id = raw.id;
    delete raw.id;
    if (!id) throw new ActionError('User id missing');
    const parsed = userSchema.safeParse(raw);
    if (!parsed.success) return zodToResult(parsed.error);
    if (!ALLOWED_ROLES.includes(parsed.data.role)) {
      throw new ActionError('This role cannot be assigned from user management');
    }
    await connectDB();

    const target = await User.findOne({ _id: id, schoolId: admin.schoolId, isDeleted: false });
    if (!target) throw new ActionError('User not found', 404);
    if (String(target._id) === admin.id && parsed.data.role !== 'admin') {
      throw new ActionError('You cannot remove your own admin role');
    }
    if (parsed.data.email !== target.email && (await User.exists({ email: parsed.data.email }))) {
      throw new ActionError('This email is already in use');
    }

    const update: Record<string, unknown> = {
      name: parsed.data.name,
      email: parsed.data.email,
      role: parsed.data.role,
      permissions: parsed.data.permissions,
      phone: parsed.data.phone,
      isActive: parsed.data.isActive !== false,
    };
    if (parsed.data.password && parsed.data.password.length >= 6) {
      update.passwordHash = await hashPassword(parsed.data.password);
    }
    await User.updateOne({ _id: id }, { $set: update });
    await writeAudit({ user: admin, action: 'UPDATE_USER', entity: 'User', entityId: id });
    revalidatePath('/', 'layout');
    return { ok: true, message: 'User updated successfully' };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function toggleUserActive(id: string): Promise<ActionResult> {
  try {
    const admin = await requireUser(['admin'], 'users');
    if (id === admin.id) throw new ActionError('You cannot disable your own account');
    await connectDB();
    const target = await User.findOne({ _id: id, schoolId: admin.schoolId });
    if (!target) throw new ActionError('User not found', 404);
    target.isActive = !target.isActive;
    await target.save();
    await writeAudit({
      user: admin,
      action: target.isActive ? 'ENABLE_USER' : 'DISABLE_USER',
      entity: 'User',
      entityId: id,
    });
    revalidatePath('/', 'layout');
    return { ok: true, message: target.isActive ? 'Account enabled' : 'Account disabled' };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function resetUserPassword(id: string): Promise<ActionResult> {
  try {
    const admin = await requireUser(['admin'], 'users');
    await connectDB();
    const target = await User.findOne({ _id: id, schoolId: admin.schoolId, isDeleted: false }).lean();
    if (!target) throw new ActionError('User not found', 404);
    const password = await resetAccountPassword(id);
    await writeAudit({ user: admin, action: 'RESET_USER_PASSWORD', entity: 'User', entityId: id });
    return { ok: true, message: `New password for ${target.email}: ${password}`, data: { password } };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function deleteUser(id: string): Promise<ActionResult> {
  try {
    const admin = await requireUser(['admin'], 'users');
    if (id === admin.id) throw new ActionError('You cannot delete your own account');
    await connectDB();
    const target = await User.findOne({ _id: id, schoolId: admin.schoolId });
    if (!target) throw new ActionError('User not found', 404);
    if (target.role === 'admin') {
      const admins = await User.countDocuments({
        schoolId: admin.schoolId,
        role: 'admin',
        isDeleted: false,
        isActive: true,
      });
      if (admins <= 1) throw new ActionError('At least one active school admin must remain');
    }
    target.isDeleted = true;
    target.deletedAt = new Date();
    target.isActive = false;
    await target.save();
    await writeAudit({ user: admin, action: 'DELETE_USER', entity: 'User', entityId: id });
    revalidatePath('/', 'layout');
    return { ok: true, message: 'User account deleted' };
  } catch (error) {
    return handleActionError(error);
  }
}
