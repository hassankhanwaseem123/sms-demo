'use server';

import { revalidatePath } from 'next/cache';
import { Types } from 'mongoose';
import { connectDB } from '@/lib/db';
import { requireUser, handleActionError, formToObject } from '@/lib/crud';
import { ActionError } from '@/lib/tenant';
import { schoolCreateSchema, schoolSchema, planSchema, subscriptionSchema, platformNoticeSchema, platformSettingsSchema } from '@/lib/validations';
import { createLoginAccount, hashPassword } from '@/lib/accounts';
import { signImpersonationToken } from '@/lib/impersonation';
import { writeAudit } from '@/lib/audit';
import { slugify, generatePassword } from '@/lib/utils';
import { School, User, Plan, Subscription, Setting, Notice, AuditLog, Student, Teacher } from '@/models';
import type { ActionResult } from '@/types';

/* ------------------------------------------------------------------ */
/* Schools                                                             */
/* ------------------------------------------------------------------ */
export async function createSchool(formData: FormData): Promise<ActionResult> {
  try {
    const admin = await requireUser(['superadmin']);
    const parsed = schoolCreateSchema.safeParse(formToObject(formData));
    if (!parsed.success) {
      return { ok: false, message: parsed.error.issues[0]?.message ?? 'Validation failed' };
    }
    const data = parsed.data;
    await connectDB();

    let slug = data.slug ? slugify(data.slug) : slugify(data.name);
    if (!slug) slug = `school-${Date.now()}`;
    let suffix = 1;
    while (await School.exists({ slug })) {
      slug = `${slugify(data.slug || data.name)}-${suffix}`;
      suffix += 1;
    }

    const existingUser = await User.findOne({ email: data.adminEmail });
    if (existingUser) throw new ActionError('An account with this admin email already exists');

    const plan = data.planId ? await Plan.findById(data.planId) : null;
    const trialDays = 14;
    const expiry = data.planExpiry ?? new Date(Date.now() + trialDays * 86400000);

    const school = await School.create({
      name: data.name,
      type: data.type,
      slug,
      logo: data.logo || null,
      address: data.address,
      city: data.city,
      country: data.country,
      phone: data.phone,
      email: data.email,
      website: data.website,
      planId: data.planId ?? null,
      planStatus: plan ? 'active' : 'trial',
      planExpiry: expiry,
      isActive: true,
      createdBy: admin.id,
      settings: { currency: 'PKR', sessionLabel: '' },
    });

    const password = data.adminPassword && data.adminPassword.length >= 6 ? data.adminPassword : generatePassword(10);
    await createLoginAccount({
      name: data.adminName,
      email: data.adminEmail,
      password,
      role: 'admin',
      schoolId: String(school._id),
      createdBy: admin.id,
    });

    if (plan) {
      await Subscription.create({
        schoolId: school._id,
        planId: plan._id,
        invoiceNo: `INV-${Date.now().toString().slice(-8)}`,
        amount: plan.price,
        currency: plan.currency,
        startDate: new Date(),
        endDate: expiry,
        status: 'active',
        paymentStatus: 'unpaid',
        createdBy: admin.id,
      });
    }

    await writeAudit({
      user: admin,
      action: 'CREATE_SCHOOL',
      entity: 'School',
      entityId: String(school._id),
      meta: { name: school.name, adminEmail: data.adminEmail },
    });

    revalidatePath('/', 'layout');
    return {
      ok: true,
      message: `School created. Admin login — ${data.adminEmail} / ${password}`,
      data: { email: data.adminEmail, password, slug, schoolId: String(school._id) },
    };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function updateSchool(formData: FormData): Promise<ActionResult> {
  try {
    const admin = await requireUser(['superadmin']);
    const raw = formToObject(formData);
    const id = raw.id;
    delete raw.id;
    if (!id) throw new ActionError('School id missing');
    const parsed = schoolSchema.safeParse(raw);
    if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? 'Validation failed' };
    await connectDB();

    const data = parsed.data;
    const update: Record<string, unknown> = {
      name: data.name,
      type: data.type,
      address: data.address,
      city: data.city,
      country: data.country,
      phone: data.phone,
      email: data.email,
      website: data.website,
      logo: data.logo || null,
      planExpiry: data.planExpiry ?? null,
    };
    if (data.slug) update.slug = slugify(data.slug);
    if (data.planId) update.planId = data.planId;
    if (data.isActive !== undefined) update.isActive = data.isActive;

    await School.findByIdAndUpdate(id, { $set: update }, { runValidators: true });
    await writeAudit({ user: admin, action: 'UPDATE_SCHOOL', entity: 'School', entityId: id });
    revalidatePath('/', 'layout');
    return { ok: true, message: 'School updated successfully' };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function setSchoolStatus(id: string, action: 'suspend' | 'activate' | 'delete'): Promise<ActionResult> {
  try {
    const admin = await requireUser(['superadmin']);
    await connectDB();
    if (action === 'delete') {
      await School.findByIdAndUpdate(id, { $set: { isDeleted: true, deletedAt: new Date(), isActive: false } });
      await User.updateMany({ schoolId: id }, { $set: { isActive: false } });
    } else if (action === 'suspend') {
      await School.findByIdAndUpdate(id, { $set: { isActive: false, planStatus: 'suspended' } });
    } else {
      await School.findByIdAndUpdate(id, { $set: { isActive: true, planStatus: 'active' } });
    }
    await writeAudit({
      user: admin,
      action: `SCHOOL_${action.toUpperCase()}`,
      entity: 'School',
      entityId: id,
    });
    revalidatePath('/', 'layout');
    return { ok: true, message: `School ${action === 'delete' ? 'deleted' : action === 'suspend' ? 'suspended' : 'activated'}` };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function impersonateSchoolAdmin(schoolId: string): Promise<ActionResult> {
  try {
    const admin = await requireUser(['superadmin']);
    await connectDB();
    const target = await User.findOne({ schoolId, role: 'admin', isDeleted: false, isActive: true });
    if (!target) throw new ActionError('This school has no active admin account');

    const token = signImpersonationToken({ adminId: admin.id, targetUserId: String(target._id) });
    await writeAudit({
      user: admin,
      action: 'IMPERSONATE_REQUEST',
      entity: 'User',
      entityId: String(target._id),
      meta: { targetEmail: target.email, schoolId },
    });
    return { ok: true, message: 'Impersonation token generated', data: { token, email: target.email } };
  } catch (error) {
    return handleActionError(error);
  }
}

/* ------------------------------------------------------------------ */
/* Plans                                                               */
/* ------------------------------------------------------------------ */
export async function createPlan(formData: FormData): Promise<ActionResult> {
  try {
    const admin = await requireUser(['superadmin']);
    const parsed = planSchema.safeParse(formToObject(formData));
    if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? 'Validation failed' };
    await connectDB();
    const { limitsStudents, limitsTeachers, limitsStorageMb, features, ...rest } = parsed.data;
    const plan = await Plan.create({
      ...rest,
      limits: { students: limitsStudents, teachers: limitsTeachers, storageMb: limitsStorageMb },
      features,
    });
    await writeAudit({ user: admin, action: 'CREATE_PLAN', entity: 'Plan', entityId: String(plan._id), meta: { name: plan.name } });
    revalidatePath('/', 'layout');
    return { ok: true, message: 'Plan created successfully' };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function updatePlan(formData: FormData): Promise<ActionResult> {
  try {
    const admin = await requireUser(['superadmin']);
    const raw = formToObject(formData);
    const id = raw.id;
    delete raw.id;
    const parsed = planSchema.safeParse(raw);
    if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? 'Validation failed' };
    if (!id) throw new ActionError('Plan id missing');
    await connectDB();
    const { limitsStudents, limitsTeachers, limitsStorageMb, features, ...rest } = parsed.data;
    await Plan.findByIdAndUpdate(id, {
      $set: {
        ...rest,
        limits: { students: limitsStudents, teachers: limitsTeachers, storageMb: limitsStorageMb },
        features,
      },
    });
    await writeAudit({ user: admin, action: 'UPDATE_PLAN', entity: 'Plan', entityId: id });
    revalidatePath('/', 'layout');
    return { ok: true, message: 'Plan updated successfully' };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function deletePlan(id: string): Promise<ActionResult> {
  try {
    const admin = await requireUser(['superadmin']);
    await connectDB();
    const inUse = await School.countDocuments({ planId: id, isDeleted: false });
    if (inUse > 0) throw new ActionError(`This plan is assigned to ${inUse} school(s). Reassign them first.`);
    await Plan.findByIdAndUpdate(id, { $set: { isDeleted: true, deletedAt: new Date() } });
    await writeAudit({ user: admin, action: 'DELETE_PLAN', entity: 'Plan', entityId: id });
    revalidatePath('/', 'layout');
    return { ok: true, message: 'Plan deleted' };
  } catch (error) {
    return handleActionError(error);
  }
}

/* ------------------------------------------------------------------ */
/* Subscriptions                                                       */
/* ------------------------------------------------------------------ */
export async function createSubscription(formData: FormData): Promise<ActionResult> {
  try {
    const admin = await requireUser(['superadmin']);
    const parsed = subscriptionSchema.safeParse(formToObject(formData));
    if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? 'Validation failed' };
    await connectDB();
    const data = parsed.data;
    const school = await School.findById(data.schoolId);
    if (!school) throw new ActionError('School not found');

    const subscription = await Subscription.create({
      ...data,
      invoiceNo: `INV-${Date.now().toString().slice(-8)}`,
      paidAt: data.paymentStatus === 'paid' ? new Date() : null,
      createdBy: admin.id,
    });

    await School.findByIdAndUpdate(data.schoolId, {
      $set: {
        planId: data.planId,
        planStatus: data.status === 'active' ? 'active' : school.planStatus,
        planExpiry: data.endDate,
      },
    });

    await writeAudit({
      user: admin,
      action: 'CREATE_SUBSCRIPTION',
      entity: 'Subscription',
      entityId: String(subscription._id),
      meta: { schoolId: data.schoolId, amount: data.amount },
    });
    revalidatePath('/', 'layout');
    return { ok: true, message: `Invoice ${subscription.invoiceNo} recorded` };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function updateSubscriptionPayment(id: string, paymentStatus: 'paid' | 'unpaid' | 'refunded'): Promise<ActionResult> {
  try {
    const admin = await requireUser(['superadmin']);
    await connectDB();
    const sub = await Subscription.findByIdAndUpdate(
      id,
      { $set: { paymentStatus, paidAt: paymentStatus === 'paid' ? new Date() : null } },
      { new: true }
    );
    if (!sub) throw new ActionError('Subscription not found');
    await writeAudit({ user: admin, action: 'SUBSCRIPTION_PAYMENT', entity: 'Subscription', entityId: id, meta: { paymentStatus } });
    revalidatePath('/', 'layout');
    return { ok: true, message: `Invoice marked ${paymentStatus}` };
  } catch (error) {
    return handleActionError(error);
  }
}

/* ------------------------------------------------------------------ */
/* Announcements & platform settings                                   */
/* ------------------------------------------------------------------ */
export async function createPlatformAnnouncement(formData: FormData): Promise<ActionResult> {
  try {
    const admin = await requireUser(['superadmin']);
    const parsed = platformNoticeSchema.safeParse(formToObject(formData));
    if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? 'Validation failed' };
    await connectDB();
    await Notice.create({
      schoolId: null,
      title: parsed.data.title,
      body: parsed.data.body,
      audience: 'platform',
      isPlatform: true,
      isPinned: Boolean(parsed.data.isPinned),
      expiresAt: parsed.data.expiresAt ?? null,
      publishedAt: new Date(),
      createdBy: admin.id,
    });
    await writeAudit({ user: admin, action: 'CREATE_PLATFORM_NOTICE', entity: 'Notice' });
    revalidatePath('/', 'layout');
    return { ok: true, message: 'Platform announcement published' };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function deletePlatformAnnouncement(id: string): Promise<ActionResult> {
  try {
    const admin = await requireUser(['superadmin']);
    await connectDB();
    await Notice.findOneAndUpdate({ _id: id, isPlatform: true }, { $set: { isDeleted: true, deletedAt: new Date() } });
    await writeAudit({ user: admin, action: 'DELETE_PLATFORM_NOTICE', entity: 'Notice', entityId: id });
    revalidatePath('/', 'layout');
    return { ok: true, message: 'Announcement removed' };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function updatePlatformSettings(formData: FormData): Promise<ActionResult> {
  try {
    const admin = await requireUser(['superadmin']);
    const parsed = platformSettingsSchema.safeParse(formToObject(formData));
    if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? 'Validation failed' };
    await connectDB();
    await Setting.findOneAndUpdate(
      { schoolId: null },
      { $set: parsed.data },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    await writeAudit({ user: admin, action: 'UPDATE_PLATFORM_SETTINGS', entity: 'Setting' });
    revalidatePath('/', 'layout');
    return { ok: true, message: 'Platform settings saved' };
  } catch (error) {
    return handleActionError(error);
  }
}

/* ------------------------------------------------------------------ */
/* School detail aggregates                                            */
/* ------------------------------------------------------------------ */
export async function getSchoolStats(schoolId: string) {
  await connectDB();
  const [students, teachers] = await Promise.all([
    Student.countDocuments({ schoolId, isDeleted: false, status: 'active' }),
    Teacher.countDocuments({ schoolId, isDeleted: false, status: 'active' }),
  ]);
  return { students, teachers };
}

export async function adminResetSchoolPassword(schoolId: string): Promise<ActionResult> {
  try {
    const admin = await requireUser(['superadmin']);
    await connectDB();
    const target = await User.findOne({ schoolId, role: 'admin', isDeleted: false });
    if (!target) throw new ActionError('No admin account for this school');
    const password = generatePassword(10);
    await User.updateOne(
      { _id: target._id },
      { $set: { passwordHash: await hashPassword(password), mustChangePassword: true } }
    );
    await writeAudit({ user: admin, action: 'RESET_SCHOOL_ADMIN_PASSWORD', entity: 'User', entityId: String(target._id) });
    return { ok: true, message: `New password for ${target.email}: ${password}`, data: { password } };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function deleteSchool(id: string): Promise<ActionResult> {
  return setSchoolStatus(id, 'delete');
}

export async function suspendSchool(id: string): Promise<ActionResult> {
  return setSchoolStatus(id, 'suspend');
}

export async function activateSchool(id: string): Promise<ActionResult> {
  return setSchoolStatus(id, 'activate');
}
