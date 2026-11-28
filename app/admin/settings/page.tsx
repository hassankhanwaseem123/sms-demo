import { requireRole } from '@/lib/session';
import { connectDB } from '@/lib/db';
import { School } from '@/models';
import { PageHeader } from '@/components/ui/states';
import { SchoolSettingsForm } from '@/components/admin/school-settings-form';
import { plain } from '@/lib/serialize';

export const metadata = { title: 'School settings' };

export default async function SettingsPage() {
  const user = await requireRole(['admin']);
  await connectDB();
  if (!user.schoolId) return null;
  const school = await School.findById(user.schoolId).lean();
  if (!school) return null;
  return (
    <div className="space-y-5">
      <PageHeader
        title="School settings"
        description="Branding, contact details, fee rules, receipt header and the current session."
      />
      <SchoolSettingsForm school={plain(school)} />
    </div>
  );
}
