import { Notice } from '@/models';
import { connectDB } from '@/lib/db';
import type { SessionUser } from '@/types';

export interface PortalNotice {
  _id: string;
  title: string;
  body: string;
  publishedAt: string;
}

export async function getPortalNotices(user: SessionUser, limit = 5): Promise<PortalNotice[]> {
  try {
    await connectDB();
    const audience =
      user.role === 'teacher'
        ? ['all', 'teachers']
        : user.role === 'student' || user.role === 'parent'
          ? ['all', 'students', 'parents']
          : ['all'];

    const filter = user.role === 'superadmin'
      ? { isDeleted: false, isPlatform: true }
      : {
          isDeleted: false,
          $or: [{ schoolId: user.schoolId }, { isPlatform: true }],
          audience: { $in: [...audience, 'all'] },
        };

    const notices = await Notice.find(filter).sort({ isPinned: -1, publishedAt: -1 }).limit(limit).lean();
    return notices.map((n) => ({
      _id: String(n._id),
      title: n.title,
      body: n.body,
      publishedAt: new Date(n.publishedAt ?? n.createdAt ?? Date.now()).toISOString(),
    }));
  } catch (error) {
    console.error('Failed to load notices', error);
    return [];
  }
}
