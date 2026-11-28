import { requireRole } from '@/lib/session';
import { connectDB } from '@/lib/db';
import { AuditLog, School } from '@/models';
import { PageHeader } from '@/components/ui/states';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { formatDate } from '@/lib/utils';

export const metadata = { title: 'Audit logs' };

export default async function AuditLogsPage({
  searchParams,
}: {
  searchParams: { page?: string; schoolId?: string; action?: string };
}) {
  await requireRole(['superadmin']);
  await connectDB();

  const page = Math.max(1, Number(searchParams.page ?? 1));
  const limit = 40;
  const filter: Record<string, unknown> = {};
  if (searchParams.schoolId) filter.schoolId = searchParams.schoolId;
  if (searchParams.action) filter.action = { $regex: searchParams.action, $options: 'i' };

  const [logs, total, schools] = await Promise.all([
    AuditLog.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    AuditLog.countDocuments(filter),
    School.find({ isDeleted: false }).select('name').sort({ name: 1 }).lean(),
  ]);

  const pages = Math.max(1, Math.ceil(total / limit));
  const schoolNames = new Map(schools.map((s) => [String(s._id), s.name]));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Audit trail"
        description={`${total.toLocaleString()} privileged action(s) recorded across the platform.`}
      />

      <Card>
        <CardContent className="pt-4">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="pb-2 pr-3 font-medium">When</th>
                  <th className="pb-2 pr-3 font-medium">Actor</th>
                  <th className="pb-2 pr-3 font-medium">Action</th>
                  <th className="pb-2 pr-3 font-medium">Entity</th>
                  <th className="pb-2 font-medium">School</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={String(log._id)} className="border-b last:border-0">
                    <td className="whitespace-nowrap py-2.5 pr-3 text-xs text-muted-foreground">
                      {formatDate(log.createdAt, true)}
                    </td>
                    <td className="py-2.5 pr-3">
                      <p className="font-medium">{log.userName || 'System'}</p>
                      <p className="text-xs text-muted-foreground">{log.userEmail}</p>
                    </td>
                    <td className="py-2.5 pr-3">
                      <Badge variant="outline">{log.action.replace(/_/g, ' ')}</Badge>
                    </td>
                    <td className="py-2.5 pr-3 text-xs">
                      {log.entity}
                      {log.entityId ? <span className="text-muted-foreground"> · {String(log.entityId).slice(-6)}</span> : null}
                    </td>
                    <td className="py-2.5 text-xs text-muted-foreground">
                      {log.schoolId ? schoolNames.get(String(log.schoolId)) ?? 'School' : 'Platform'}
                    </td>
                  </tr>
                ))}
                {!logs.length ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-sm text-muted-foreground">
                      No audit entries match this filter.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>

          {pages > 1 ? (
            <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
              <span>
                Page {page} of {pages}
              </span>
              <span>
                Showing {logs.length} of {total.toLocaleString()}
              </span>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
