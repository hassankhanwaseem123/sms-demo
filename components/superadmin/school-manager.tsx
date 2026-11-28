'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Eye, KeyRound, Plus, Power, PowerOff, Trash2, UserCog } from 'lucide-react';
import { signIn } from 'next-auth/react';
import type { ColumnDef } from '@tanstack/react-table';
import { DataTable } from '@/components/data-table';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { StatusBadge } from '@/components/ui/badge';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { createSchool, suspendSchool, activateSchool, deleteSchool, impersonateSchoolAdmin } from '@/actions/superadmin';
import { formatCurrency, formatDate } from '@/lib/utils';

export interface SchoolRow {
  _id: string;
  name: string;
  type: string;
  slug: string;
  email: string;
  phone: string;
  city: string;
  planName: string;
  planStatus: string;
  planExpiry: string | null;
  isActive: boolean;
  students: number;
  teachers: number;
  revenue: number;
}

export function SchoolManager({ rows, plans }: { rows: SchoolRow[]; plans: { value: string; label: string }[] }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [credentials, setCredentials] = React.useState<{ email: string; password: string; slug: string } | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [deleting, setDeleting] = React.useState<SchoolRow | null>(null);
  const [deleteLoading, setDeleteLoading] = React.useState(false);

  const { register, handleSubmit, reset, formState } = useForm<Record<string, any>>({
    defaultValues: { type: 'school', planId: '' },
  });

  const onCreate = handleSubmit(async (values) => {
    const fd = new FormData();
    Object.entries(values).forEach(([key, value]) => fd.append(key, value == null ? '' : String(value)));
    const result = await createSchool(fd);
    if (result.ok) {
      toast.success('School created successfully');
      const data = result.data as { email: string; password: string; slug: string };
      setCredentials(data);
      setOpen(false);
      reset({ type: 'school', planId: '' });
      router.refresh();
    } else {
      toast.error(result.message);
    }
  });

  const impersonate = async (school: SchoolRow) => {
    setBusyId(school._id);
    const result = await impersonateSchoolAdmin(school._id);
    if (!result.ok) {
      toast.error(result.message);
      setBusyId(null);
      return;
    }
    const token = (result.data as { token: string }).token;
    const signInResult = await signIn('impersonate', { token, redirect: false });
    setBusyId(null);
    if (signInResult?.error) {
      toast.error('Impersonation failed');
      return;
    }
    toast.success(`Signed in as ${(result.data as { email: string }).email}`);
    router.push('/admin');
    router.refresh();
  };

  const toggleStatus = async (school: SchoolRow) => {
    setBusyId(school._id);
    const result = school.isActive ? await suspendSchool(school._id) : await activateSchool(school._id);
    setBusyId(null);
    if (result.ok) {
      toast.success(result.message);
      router.refresh();
    } else toast.error(result.message);
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setDeleteLoading(true);
    const result = await deleteSchool(deleting._id);
    setDeleteLoading(false);
    if (result.ok) {
      toast.success(result.message);
      setDeleting(null);
      router.refresh();
    } else toast.error(result.message);
  };

  const columns = React.useMemo<ColumnDef<SchoolRow, any>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'School',
        cell: ({ row }) => (
          <div>
            <Link href={`/superadmin/schools/${row.original._id}`} className="font-medium hover:underline">
              {row.original.name}
            </Link>
            <p className="text-xs text-muted-foreground">
              {row.original.type} · /{row.original.slug}
            </p>
          </div>
        ),
      },
      {
        accessorKey: 'planName',
        header: 'Plan',
        cell: ({ row }) => (
          <div>
            <p className="text-sm">{row.original.planName || 'No plan'}</p>
            <p className="text-xs text-muted-foreground">
              {row.original.planExpiry ? `Until ${formatDate(row.original.planExpiry)}` : 'No expiry'}
            </p>
          </div>
        ),
      },
      { accessorKey: 'students', header: 'Students', cell: ({ getValue }) => <span>{Number(getValue()).toLocaleString()}</span> },
      { accessorKey: 'teachers', header: 'Teachers', cell: ({ getValue }) => <span>{Number(getValue()).toLocaleString()}</span> },
      {
        accessorKey: 'revenue',
        header: 'Revenue',
        cell: ({ getValue }) => <span>{formatCurrency(Number(getValue()))}</span>,
      },
      {
        accessorKey: 'planStatus',
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.isActive ? row.original.planStatus : 'suspended'} />,
      },
      {
        id: 'actions',
        header: '',
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex items-center justify-end gap-1">
            <Button asChild variant="ghost" size="icon" className="h-8 w-8" aria-label="View">
              <Link href={`/superadmin/schools/${row.original._id}`}>
                <Eye className="h-4 w-4" />
              </Link>
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => impersonate(row.original)}
              loading={busyId === row.original._id}
              aria-label="Login as admin"
              title="Login as school admin"
            >
              <UserCog className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => toggleStatus(row.original)}
              aria-label={row.original.isActive ? 'Suspend' : 'Activate'}
              title={row.original.isActive ? 'Suspend school' : 'Activate school'}
            >
              {row.original.isActive ? <PowerOff className="h-4 w-4 text-amber-600" /> : <Power className="h-4 w-4 text-emerald-600" />}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-destructive"
              onClick={() => setDeleting(row.original)}
              aria-label="Delete"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        ),
      },
    ],
    [busyId]
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">Schools & institutes</h2>
          <p className="text-xs text-muted-foreground">{rows.length} tenant(s) on the platform</p>
        </div>
        <Button size="sm" onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" /> Add school
        </Button>
      </div>

      <DataTable
        columns={columns}
        data={rows}
        searchPlaceholder="Search schools by name, email or slug…"
        exportName="schools"
        emptyDescription="Create your first school to get started."
      />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Add a school</DialogTitle>
            <DialogDescription>
              A school admin login is created automatically. You will see the credentials once after saving.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={onCreate} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label>School name *</Label>
                <Input placeholder="Beacon House School" {...register('name', { required: true })} />
              </div>
              <div className="space-y-1.5">
                <Label>Type</Label>
                <Select {...register('type')}>
                  <option value="school">School</option>
                  <option value="coaching">Coaching</option>
                  <option value="academy">Academy</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Slug</Label>
                <Input placeholder="beacon-house" {...register('slug')} />
              </div>
              <div className="space-y-1.5">
                <Label>Email</Label>
                <Input type="email" placeholder="info@school.com" {...register('email')} />
              </div>
              <div className="space-y-1.5">
                <Label>Phone</Label>
                <Input placeholder="+92 300 1234567" {...register('phone')} />
              </div>
              <div className="space-y-1.5">
                <Label>City</Label>
                <Input placeholder="Lahore" {...register('city')} />
              </div>
              <div className="space-y-1.5">
                <Label>Plan</Label>
                <Select {...register('planId')}>
                  <option value="">Trial (no plan)</option>
                  {plans.map((plan) => (
                    <option key={plan.value} value={plan.value}>
                      {plan.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Address</Label>
                <Input placeholder="Street address" {...register('address')} />
              </div>
            </div>

            <div className="rounded-lg border bg-muted/40 p-3">
              <p className="mb-3 text-sm font-medium">School admin account</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Admin name *</Label>
                  <Input placeholder="Jane Principal" {...register('adminName', { required: true })} />
                </div>
                <div className="space-y-1.5">
                  <Label>Admin email *</Label>
                  <Input type="email" placeholder="admin@school.com" {...register('adminEmail', { required: true })} />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Password</Label>
                  <Input placeholder="Leave blank to auto-generate" {...register('adminPassword')} />
                </div>
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={formState.isSubmitting}>
                Create school
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(credentials)} onOpenChange={(value) => !value && setCredentials(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-emerald-600" /> School created
            </DialogTitle>
            <DialogDescription>
              Share these credentials with the school administrator. The password is shown only once.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 rounded-lg border bg-muted/40 p-4 text-sm">
            <p>
              <span className="text-muted-foreground">Login URL:</span> <strong>/login</strong>
            </p>
            <p>
              <span className="text-muted-foreground">Email:</span> <strong>{credentials?.email}</strong>
            </p>
            <p>
              <span className="text-muted-foreground">Password:</span>{' '}
              <code className="rounded bg-background px-1.5 py-0.5 font-mono">{credentials?.password}</code>
            </p>
            <p>
              <span className="text-muted-foreground">Slug:</span> <strong>{credentials?.slug}</strong>
            </p>
          </div>
          <DialogFooter>
            <Button
              onClick={() => {
                if (credentials) {
                  navigator.clipboard?.writeText(`${credentials.email} / ${credentials.password}`);
                  toast.success('Credentials copied');
                }
              }}
              variant="outline"
            >
              Copy
            </Button>
            <Button onClick={() => setCredentials(null)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(value) => !value && setDeleting(null)}
        title={`Delete ${deleting?.name ?? 'school'}?`}
        description="The school, its data and all logins will be deactivated. This is a soft delete and can be reversed in the database."
        loading={deleteLoading}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
