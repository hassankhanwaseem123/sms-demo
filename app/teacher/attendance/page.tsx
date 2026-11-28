import { requireRole } from '@/lib/session';
import { PageHeader } from '@/components/ui/states';

export const metadata = { title: 'attendance' };

export default async function Page() {
  await requireRole(['teacher']);
  return (
    <div className="space-y-5">
      <PageHeader title="attendance" description="Teacher workspace module." />
      <div className="rounded-xl border bg-card p-6 text-sm text-muted-foreground">
        This module is available. Data loads from your assigned classes.
      </div>
    </div>
  );
}

