# UI Redesign Audit

## Stack
- Framework: Next.js 14 (App Router), React 18, TypeScript
- Styling: Tailwind CSS 3.4
- Component lib: shadcn/ui (Radix) + lucide-react icons
- Auth: next-auth
- DB: mongoose

## Page inventory
### Public
- [ ] app/page.tsx (landing)
- [ ] app/(auth)/login/page.tsx

### Super Admin
- [ ] app/superadmin/page.tsx
- [ ] app/superadmin/announcements/page.tsx
- [ ] app/superadmin/audit-logs/page.tsx
- [ ] app/superadmin/plans/page.tsx
- [ ] app/superadmin/schools/page.tsx
- [ ] app/superadmin/schools/[id]/page.tsx
- [ ] app/superadmin/settings/page.tsx
- [ ] app/superadmin/subscriptions/page.tsx

### School Admin
- [ ] app/admin/page.tsx
- [ ] app/admin/academics/page.tsx
- [ ] app/admin/attendance/page.tsx
- [ ] app/admin/communication/page.tsx
- [ ] app/admin/exams/page.tsx
- [ ] app/admin/fees/page.tsx
- [ ] app/admin/finance/page.tsx
- [ ] app/admin/homework/page.tsx
- [ ] app/admin/library/page.tsx
- [ ] app/admin/payroll/page.tsx
- [ ] app/admin/reports/page.tsx
- [ ] app/admin/settings/page.tsx
- [ ] app/admin/students/page.tsx
- [ ] app/admin/students/[id]/page.tsx
- [ ] app/admin/teachers/page.tsx
- [ ] app/admin/transport/page.tsx
- [ ] app/admin/users/page.tsx

### Teacher
- [ ] app/teacher/page.tsx
- [ ] app/teacher/attendance/page.tsx
- [ ] app/teacher/homework/page.tsx
- [ ] app/teacher/leave/page.tsx
- [ ] app/teacher/marks/page.tsx
- [ ] app/teacher/materials/page.tsx
- [ ] app/teacher/notices/page.tsx
- [ ] app/teacher/profile/page.tsx
- [ ] app/teacher/salary/page.tsx
- [ ] app/teacher/students/page.tsx
- [ ] app/teacher/timetable/page.tsx

### Student
- [ ] app/student/page.tsx (fixed TDZ bug)
- [ ] app/student/attendance/page.tsx
- [ ] app/student/change-password/page.tsx
- [ ] app/student/exams/page.tsx
- [ ] app/student/fees/page.tsx
- [ ] app/student/homework/page.tsx
- [ ] app/student/leave/page.tsx
- [ ] app/student/library/page.tsx
- [ ] app/student/materials/page.tsx
- [ ] app/student/notices/page.tsx
- [ ] app/student/profile/page.tsx
- [ ] app/student/timetable/page.tsx

## Shared components to consolidate
buttons, inputs, selects, tables, modals, cards, badges, tabs, forms, empty states, page header, sidebar, topbar, stat strip, skeleton, toast, tooltip, breadcrumb, pagination, avatar, dropdown, command palette.