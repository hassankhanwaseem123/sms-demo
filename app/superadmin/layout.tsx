import { requireRole } from '@/lib/session';
import { SUPERADMIN_NAV } from '@/lib/nav';
import { PortalShell } from '@/components/layout/portal-shell';
import { getPortalNotices } from '@/lib/notices';

export default async function SuperAdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole(['superadmin']);
  const notices = await getPortalNotices(user);
  return (
    <PortalShell
      user={user}
      nav={SUPERADMIN_NAV}
      portalLabel="Platform Console"
      notices={notices}
      noticesHref="/superadmin/announcements"
      accent="from-violet-500 to-fuchsia-600"
    >
      {children}
    </PortalShell>
  );
}
