import { headers } from 'next/headers';
import { AuditLog } from '@/models';
import type { SessionUser } from '@/types';

interface AuditInput {
  user?: SessionUser | null;
  schoolId?: string | null;
  action: string;
  entity?: string;
  entityId?: string;
  meta?: Record<string, unknown>;
}

export async function writeAudit({ user, schoolId, action, entity, entityId, meta }: AuditInput) {
  try {
    let ip = '';
    let userAgent = '';
    try {
      const h = headers();
      ip = h.get('x-forwarded-for')?.split(',')[0]?.trim() || h.get('x-real-ip') || '';
      userAgent = h.get('user-agent') || '';
    } catch {
      /* headers() is unavailable in some contexts (e.g. seed script) */
    }

    await AuditLog.create({
      schoolId: schoolId ?? user?.schoolId ?? null,
      userId: user?.id ?? null,
      userEmail: user?.email ?? 'system',
      action,
      entity: entity ?? '',
      entityId: entityId ?? '',
      meta: meta ?? {},
      ip,
      userAgent,
      impersonatedBy: user?.impersonatedBy ?? null,
    });
  } catch (error) {
    // Auditing must never break the primary operation.
    console.error('Failed to write audit log', error);
  }
}
