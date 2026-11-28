import type { DefaultSession } from 'next-auth';

export type Role =
  | 'superadmin'
  | 'admin'
  | 'accountant'
  | 'receptionist'
  | 'teacher'
  | 'student'
  | 'parent';

export type Portal = 'superadmin' | 'admin' | 'teacher' | 'student';

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  schoolId: string | null;
  schoolName?: string | null;
  studentId?: string | null;
  teacherId?: string | null;
  permissions?: string[];
  avatar?: string | null;
  impersonatedBy?: string | null;
}

export interface ActionResult<T = unknown> {
  ok: boolean;
  message: string;
  data?: T;
  fieldErrors?: Record<string, string[]>;
}

export interface Paginated<T> {
  rows: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export const ROLE_PORTAL: Record<Role, Portal> = {
  superadmin: 'superadmin',
  admin: 'admin',
  accountant: 'admin',
  receptionist: 'admin',
  teacher: 'teacher',
  student: 'student',
  parent: 'student',
};

export const PORTAL_HOME: Record<Portal, string> = {
  superadmin: '/superadmin',
  admin: '/admin',
  teacher: '/teacher',
  student: '/student',
};

declare module 'next-auth' {
  interface Session {
    user: {
      id: string;
      role: Role;
      schoolId: string | null;
      schoolName?: string | null;
      studentId?: string | null;
      teacherId?: string | null;
      permissions?: string[];
      impersonatedBy?: string | null;
    } & DefaultSession['user'];
  }

  interface User {
    id: string;
    role: Role;
    schoolId: string | null;
    schoolName?: string | null;
    studentId?: string | null;
    teacherId?: string | null;
    permissions?: string[];
    impersonatedBy?: string | null;
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    id: string;
    role: Role;
    schoolId: string | null;
    schoolName?: string | null;
    studentId?: string | null;
    teacherId?: string | null;
    permissions?: string[];
    impersonatedBy?: string | null;
  }
}
