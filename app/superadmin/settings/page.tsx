import { requireRole } from '@/lib/session';
import { connectDB } from '@/lib/db';
import { Setting } from '@/models';
import { PageHeader } from '@/components/ui/states';
import { PlatformSettingsForm } from '@/components/superadmin/platform-settings-form';

export const metadata = { title: 'Platform settings' };

export default async function SuperAdminSettingsPage() {
  await requireRole(['superadmin']);
  await connectDB();
  const setting = await Setting.findOne({ schoolId: null }).lean();

  return (
    <div className="space-y-5">
      <PageHeader
        title="Platform settings"
        description="Global configuration for the SchoolPro platform. School-level settings live in each school's admin portal."
      />
      <PlatformSettingsForm
        initial={{
          platformName: setting?.platformName ?? 'SchoolPro',
          supportEmail: setting?.supportEmail ?? 'support@schoolpro.dev',
          supportPhone: setting?.supportPhone ?? '',
          defaultCurrency: setting?.defaultCurrency ?? 'PKR',
          trialDays: setting?.trialDays ?? 14,
          allowSelfSignup: Boolean(setting?.allowSelfSignup),
          maintenanceMode: Boolean(setting?.maintenanceMode),
          smsEnabled: Boolean(setting?.smsEnabled),
          whatsappEnabled: Boolean(setting?.whatsappEnabled),
        }}
      />
    </div>
  );
}
