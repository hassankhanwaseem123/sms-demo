import { hasPermission, requireRole } from '@/lib/session';
import { ADMIN_NAV } from '@/lib/nav';
import { PortalShell } from '@/components/layout/portal-shell';
import { getPortalNotices } from '@/lib/notices';
import type { AdminPermission } from '@/lib/constants';
import type { NavItem } from '@/components/layout/portal-shell';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole(['admin', 'accountant', 'receptionist']);
  const nav = (ADMIN_NAV as readonly { label: string; href: string; icon: string; permission?: AdminPermission }[]).filter(
    (item) => !item.permission || hasPermission(user, item.permission)
  ) as NavItem[];
  const notices = await getPortalNotices(user);

  return (
    <PortalShell
      user={user}
      nav={nav}
      portalLabel="School Admin"
      notices={notices}
      noticesHref="/admin/communication"
      accent="from-blue-500 to-indigo-600"
    >
      {children}
    </PortalShell>
  );
}
