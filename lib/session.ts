import { getServerSession } from 'next-auth';
import { redirect } from 'next/navigation';
import { authOptions } from './auth';
import { PORTAL_HOME, ROLE_PORTAL } from '@/types';
import type { AdminPermission } from './constants';
import type { Portal, Role, SessionUser } from '@/types';

export async function getCurrentUser(): Promise<SessionUser | null> {
  const session = await getServerSession(authOptions);
  return (session?.user as SessionUser | undefined) ?? null;
}

export function portalHome(role: Role): string {
  return PORTAL_HOME[ROLE_PORTAL[role]] as string;
}

export function portalForRole(role: Role): Portal {
  return ROLE_PORTAL[role];
}

const DEFAULT_PERMISSIONS: Partial<Record<Role, AdminPermission[]>> = {
  accountant: ['fees', 'finance', 'reports', 'students'],
  receptionist: ['students', 'attendance', 'communication', 'reports'],
};

export function hasPermission(user: SessionUser, permission: AdminPermission): boolean {
  if (user.role === 'admin' || user.role === 'superadmin') return true;
  if (user.permissions && user.permissions.length > 0) return user.permissions.includes(permission);
  return DEFAULT_PERMISSIONS[user.role]?.includes(permission) ?? false;
}

/** Page guard. Redirects unauthenticated users to login and wrong-role users to their portal. */
export async function requireRole(roles?: Role[], permission?: AdminPermission): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  if (roles && !roles.includes(user.role)) redirect(portalHome(user.role));
  if (permission && !hasPermission(user, permission)) redirect('/admin');
  return user;
}

export async function requireSchoolUser(permission?: AdminPermission) {
  return requireRole(['admin', 'accountant', 'receptionist'], permission);
}

export async function requireTeacher() {
  return requireRole(['teacher']);
}

export async function requireStudent() {
  return requireRole(['student', 'parent']);
}
