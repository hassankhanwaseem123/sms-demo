import { requireRole } from '@/lib/session';
import { connectDB } from '@/lib/db';
import { User } from '@/models';
import { PageHeader } from '@/components/ui/states';
import { UsersManager, type UserRow } from '@/components/admin/users-manager';
import { plain } from '@/lib/serialize';

export const metadata = { title: 'Users & permissions' };

export default async function UsersPage() {
  const user = await requireRole(['admin']);
  await connectDB();
  if (!user.schoolId) return null;

  const users = await User.find({
    schoolId: user.schoolId,
    isDeleted: false,
    role: { $in: ['admin', 'accountant', 'receptionist'] },
  })
    .sort({ role: 1, name: 1 })
    .lean();

  const rows: UserRow[] = users.map((account) => ({
    _id: String(account._id),
    name: account.name,
    email: account.email,
    role: account.role,
    phone: account.phone ?? '',
    permissions: account.permissions ?? [],
    isActive: Boolean(account.isActive),
    lastLogin: account.lastLogin ? new Date(account.lastLogin).toISOString() : null,
  }));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Users & permissions"
        description="Manage staff logins and fine-tune which modules each account can access."
      />
      <UsersManager users={plain(rows)} currentUserId={user.id} />
    </div>
  );
}
