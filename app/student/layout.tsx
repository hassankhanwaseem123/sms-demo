import { requireRole } from '@/lib/session';
import { STUDENT_NAV } from '@/lib/nav';
import { PortalShell } from '@/components/layout/portal-shell';
import { getPortalNotices } from '@/lib/notices';

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole(['student', 'parent']);
  const notices = await getPortalNotices(user);
  return (
    <PortalShell
      user={user}
      nav={STUDENT_NAV}
      portalLabel={user.role === 'parent' ? 'Parent Portal' : 'Student Portal'}
      notices={notices}
      noticesHref="/student/notices"
      accent="from-amber-500 to-orange-600"
    >
      {children}
    </PortalShell>
  );
}
