import { requireRole } from '@/lib/session';
import { connectDB } from '@/lib/db';
import { Notice } from '@/models';
import { PageHeader } from '@/components/ui/states';
import { AnnouncementManager, type AnnouncementRow } from '@/components/superadmin/announcement-manager';
import { plain } from '@/lib/serialize';

export const metadata = { title: 'Announcements' };

export default async function AnnouncementsPage() {
  await requireRole(['superadmin']);
  await connectDB();

  const notices = await Notice.find({ isPlatform: true, isDeleted: false }).sort({ isPinned: -1, publishedAt: -1 }).lean();

  const rows: AnnouncementRow[] = notices.map((notice) => ({
    _id: String(notice._id),
    title: notice.title,
    body: notice.body,
    isPinned: Boolean(notice.isPinned),
    publishedAt: new Date(notice.publishedAt).toISOString(),
    expiresAt: notice.expiresAt ? new Date(notice.expiresAt).toISOString() : null,
  }));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Announcements"
        description="Broadcast product news, maintenance notices and policy updates to every school administrator."
      />
      <AnnouncementManager rows={plain(rows)} />
    </div>
  );
}
