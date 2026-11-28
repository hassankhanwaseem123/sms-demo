'use server';

import { revalidatePath } from 'next/cache';
import { connectDB } from '@/lib/db';
import { requireUser, handleActionError, formToObject, zodToResult } from '@/lib/crud';
import { ActionError } from '@/lib/tenant';
import { schoolSettingsSchema } from '@/lib/validations';
import { writeAudit } from '@/lib/audit';
import { School, Setting } from '@/models';
import type { ActionResult } from '@/types';

export async function updateSchoolSettings(formData: FormData): Promise<ActionResult> {
  try {
    const user = await requireUser(['admin'], 'settings');
    if (!user.schoolId) throw new ActionError('No school context');
    const parsed = schoolSettingsSchema.safeParse(formToObject(formData));
    if (!parsed.success) return zodToResult(parsed.error);
    await connectDB();

    const data = parsed.data;
    await School.updateOne(
      { _id: user.schoolId },
      {
        $set: {
          name: data.name,
          logo: data.logo || null,
          address: data.address,
          city: data.city,
          country: data.country,
          phone: data.phone,
          email: data.email,
          website: data.website,
          'settings.currency': data.currency,
          'settings.timezone': data.timezone,
          'settings.receiptHeader': data.receiptHeader,
          'settings.receiptFooter': data.receiptFooter,
          'settings.lateFeePerDay': data.lateFeePerDay,
          'settings.feeDueDay': data.feeDueDay,
          'settings.attendanceThreshold': data.attendanceThreshold,
          'settings.sessionLabel': data.sessionLabel,
        },
      },
      { runValidators: true }
    );

    await writeAudit({ user, action: 'UPDATE_SCHOOL_SETTINGS', entity: 'School', entityId: user.schoolId });
    revalidatePath('/', 'layout');
    return { ok: true, message: 'School settings saved' };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function getPlatformSettings() {
  await connectDB();
  return Setting.findOne({ schoolId: null }).lean();
}
