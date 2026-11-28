import { getToken } from 'next-auth/jwt';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const PORTAL_BY_ROLE: Record<string, string> = {
  superadmin: '/superadmin',
  admin: '/admin',
  accountant: '/admin',
  receptionist: '/admin',
  teacher: '/teacher',
  student: '/student',
  parent: '/student',
};

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = await getToken({ req: request, secret: process.env.NEXTAUTH_SECRET });
  const role = (token?.role as string | undefined) ?? null;

  if (pathname === '/login') {
    if (token && role) {
      return NextResponse.redirect(new URL(PORTAL_BY_ROLE[role] ?? '/', request.url));
    }
    return NextResponse.next();
  }

  if (!token || !role) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('callbackUrl', `${pathname}${request.nextUrl.search}`);
    return NextResponse.redirect(loginUrl);
  }

  const portal = PORTAL_BY_ROLE[role] ?? '/login';
  const isSuper = pathname === '/superadmin' || pathname.startsWith('/superadmin/');
  const isAdmin = pathname === '/admin' || pathname.startsWith('/admin/');
  const isTeacher = pathname === '/teacher' || pathname.startsWith('/teacher/');
  const isStudent = pathname === '/student' || pathname.startsWith('/student/');

  if (isSuper && role !== 'superadmin') return NextResponse.redirect(new URL(portal, request.url));
  if (isAdmin && !['admin', 'accountant', 'receptionist'].includes(role)) {
    return NextResponse.redirect(new URL(portal, request.url));
  }
  if (isTeacher && role !== 'teacher') return NextResponse.redirect(new URL(portal, request.url));
  if (isStudent && !['student', 'parent'].includes(role)) {
    return NextResponse.redirect(new URL(portal, request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/login', '/superadmin/:path*', '/admin/:path*', '/teacher/:path*', '/student/:path*'],
};
