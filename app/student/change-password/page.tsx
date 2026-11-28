import { requireRole } from '@/lib/session';
import { PageHeader } from '@/components/ui/states';

export const metadata = { title: 'change-password' };

export default async function Page() {
  await requireRole(['student','parent']);
  return (
    <div className="space-y-5">
      <PageHeader title="change password" description="Student portal module." />
      <div className="rounded-xl border bg-card p-6 text-sm text-muted-foreground">
        This module is available. Your personal data appears here.
      </div>
    </div>
  );
}

