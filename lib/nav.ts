import { PORTAL_HOME, ROLE_PORTAL } from '@/types';
import type { AdminPermission } from './constants';

export { PORTAL_HOME, ROLE_PORTAL };
export type { AdminPermission };

export const ADMIN_NAV = [
  { label: 'Dashboard', href: '/admin', icon: 'LayoutDashboard' },
  { label: 'Students', href: '/admin/students', icon: 'Users', permission: 'students' },
  { label: 'Teachers & Staff', href: '/admin/teachers', icon: 'GraduationCap', permission: 'teachers' },
  { label: 'Academics', href: '/admin/academics', icon: 'BookOpen', permission: 'academics' },
  { label: 'Attendance', href: '/admin/attendance', icon: 'CalendarCheck', permission: 'attendance' },
  { label: 'Fees', href: '/admin/fees', icon: 'Wallet', permission: 'fees' },
  { label: 'Exams & Results', href: '/admin/exams', icon: 'ClipboardList', permission: 'exams' },
  { label: 'Homework', href: '/admin/homework', icon: 'FileText', permission: 'academics' },
  { label: 'Payroll', href: '/admin/payroll', icon: 'Banknote', permission: 'payroll' },
  { label: 'Finance', href: '/admin/finance', icon: 'TrendingUp', permission: 'finance' },
  { label: 'Library', href: '/admin/library', icon: 'Library', permission: 'library' },
  { label: 'Transport & Hostel', href: '/admin/transport', icon: 'Bus', permission: 'transport' },
  { label: 'Communication', href: '/admin/communication', icon: 'Megaphone', permission: 'communication' },
  { label: 'Reports', href: '/admin/reports', icon: 'BarChart3', permission: 'reports' },
  { label: 'Users & Roles', href: '/admin/users', icon: 'ShieldCheck', permission: 'users' },
  { label: 'Settings', href: '/admin/settings', icon: 'Settings', permission: 'settings' },
] as const;

export const TEACHER_NAV = [
  { label: 'Dashboard', href: '/teacher', icon: 'LayoutDashboard' },
  { label: 'My Timetable', href: '/teacher/timetable', icon: 'CalendarDays' },
  { label: 'My Students', href: '/teacher/students', icon: 'Users' },
  { label: 'Attendance', href: '/teacher/attendance', icon: 'CalendarCheck' },
  { label: 'Homework', href: '/teacher/homework', icon: 'FileText' },
  { label: 'Marks & Results', href: '/teacher/marks', icon: 'ClipboardList' },
  { label: 'Study Material', href: '/teacher/materials', icon: 'FolderOpen' },
  { label: 'Notices', href: '/teacher/notices', icon: 'Megaphone' },
  { label: 'Leave', href: '/teacher/leave', icon: 'CalendarOff' },
  { label: 'Salary Slips', href: '/teacher/salary', icon: 'Banknote' },
  { label: 'My Profile', href: '/teacher/profile', icon: 'User' },
] as const;

export const STUDENT_NAV = [
  { label: 'Dashboard', href: '/student', icon: 'LayoutDashboard' },
  { label: 'My Timetable', href: '/student/timetable', icon: 'CalendarDays' },
  { label: 'Attendance', href: '/student/attendance', icon: 'CalendarCheck' },
  { label: 'Homework', href: '/student/homework', icon: 'FileText' },
  { label: 'Exams & Results', href: '/student/exams', icon: 'ClipboardList' },
  { label: 'Fees', href: '/student/fees', icon: 'Wallet' },
  { label: 'Study Material', href: '/student/materials', icon: 'FolderOpen' },
  { label: 'Library', href: '/student/library', icon: 'Library' },
  { label: 'Leave', href: '/student/leave', icon: 'CalendarOff' },
  { label: 'Notices & Events', href: '/student/notices', icon: 'Megaphone' },
  { label: 'My Profile', href: '/student/profile', icon: 'User' },
  { label: 'Change Password', href: '/student/change-password', icon: 'KeyRound' },
] as const;

export const SUPERADMIN_NAV = [
  { label: 'Dashboard', href: '/superadmin', icon: 'LayoutDashboard' },
  { label: 'Schools', href: '/superadmin/schools', icon: 'Building2' },
  { label: 'Plans', href: '/superadmin/plans', icon: 'Layers' },
  { label: 'Subscriptions', href: '/superadmin/subscriptions', icon: 'CreditCard' },
  { label: 'Announcements', href: '/superadmin/announcements', icon: 'Megaphone' },
  { label: 'Audit Logs', href: '/superadmin/audit-logs', icon: 'ScrollText' },
  { label: 'Settings', href: '/superadmin/settings', icon: 'Settings' },
] as const;

export const ROLE_LABELS: Record<string, string> = {
  superadmin: 'Super Admin',
  admin: 'School Admin',
  accountant: 'Accountant',
  receptionist: 'Receptionist',
  teacher: 'Teacher',
  student: 'Student',
  parent: 'Parent',
};
