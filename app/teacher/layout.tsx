import { requireRole } from '@/lib/session';
import { TEACHER_NAV } from '@/lib/nav';
import { PortalShell } from '@/components/layout/portal-shell';
import { getPortalNotices } from '@/lib/notices';

export default async function TeacherLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole(['teacher']);
  const notices = await getPortalNotices(user);
  return (
    <PortalShell
      user={user}
      nav={TEACHER_NAV}
      portalLabel="Teacher Portal"
      notices={notices}
      noticesHref="/teacher/notices"
      accent="from-emerald-500 to-teal-600"
    >
      {children}
    </PortalShell>
  );
}
