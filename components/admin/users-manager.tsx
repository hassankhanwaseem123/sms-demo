'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { KeyRound, Pencil, Plus, Power, Trash2 } from 'lucide-react';
import type { ColumnDef } from '@tanstack/react-table';
import { DataTable } from '@/components/data-table';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { StatusBadge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { createUser, updateUser, deleteUser, resetUserPassword, toggleUserActive } from '@/actions/users';
import { ADMIN_PERMISSIONS, ROLES } from '@/lib/constants';
import { formatDate } from '@/lib/utils';

export interface UserRow {
  _id: string;
  name: string;
  email: string;
  role: string;
  phone: string;
  permissions: string[];
  isActive: boolean;
  lastLogin: string | null;
}

const emptyForm = {
  name: '',
  email: '',
  password: '',
  role: 'accountant',
  phone: '',
  permissions: [] as string[],
  isActive: true,
};

export function UsersManager({ users, currentUserId }: { users: UserRow[]; currentUserId: string }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<UserRow | null>(null);
  const [form, setForm] = React.useState({ ...emptyForm });
  const [busy, setBusy] = React.useState<string | null>(null);
  const [deleting, setDeleting] = React.useState<UserRow | null>(null);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...emptyForm });
    setOpen(true);
  };

  const openEdit = (user: UserRow) => {
    setEditing(user);
    setForm({
      name: user.name,
      email: user.email,
      password: '',
      role: user.role,
      phone: user.phone,
      permissions: user.permissions ?? [],
      isActive: user.isActive,
    });
    setOpen(true);
  };

  const submit = async () => {
    if (!form.name.trim() || !form.email.trim()) return toast.error('Name and email are required');
    if (!editing && form.password.length < 6) return toast.error('Password must be at least 6 characters');
    setBusy('save');
    const fd = new FormData();
    if (editing) fd.append('id', editing._id);
    fd.append('name', form.name);
    fd.append('email', form.email);
    fd.append('password', form.password);
    fd.append('role', form.role);
    fd.append('phone', form.phone);
    fd.append('permissions', JSON.stringify(form.permissions));
    fd.append('isActive', form.isActive ? 'true' : 'false');
    const result = editing ? await updateUser(fd) : await createUser(fd);
    setBusy(null);
    if (result.ok) {
      toast.success(result.message);
      setOpen(false);
      router.refresh();
    } else toast.error(result.message);
  };

  const toggle = async (user: UserRow) => {
    setBusy(`toggle-${user._id}`);
    const result = await toggleUserActive(user._id);
    setBusy(null);
    if (result.ok) {
      toast.success(result.message);
      router.refresh();
    } else toast.error(result.message);
  };

  const reset = async (user: UserRow) => {
    setBusy(`reset-${user._id}`);
    const result = await resetUserPassword(user._id);
    setBusy(null);
    if (result.ok) toast.success(result.message, { duration: 10000 });
    else toast.error(result.message);
  };

  const remove = async () => {
    if (!deleting) return;
    setBusy('delete');
    const result = await deleteUser(deleting._id);
    setBusy(null);
    if (result.ok) {
      toast.success(result.message);
      setDeleting(null);
      router.refresh();
    } else toast.error(result.message);
  };

  const columns = React.useMemo<ColumnDef<UserRow, any>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'User',
        cell: ({ row }) => (
          <div>
            <p className="font-medium">{row.original.name}</p>
            <p className="text-xs text-muted-foreground">{row.original.email}</p>
          </div>
        ),
      },
      { accessorKey: 'role', header: 'Role', cell: ({ getValue }) => <StatusBadge status={String(getValue())} /> },
      { accessorKey: 'phone', header: 'Phone' },
      {
        accessorKey: 'permissions',
        header: 'Permissions',
        cell: ({ row }) =>
          row.original.role === 'admin' ? (
            <span className="text-xs text-muted-foreground">Full access</span>
          ) : (
            <span className="text-xs text-muted-foreground">
              {(row.original.permissions ?? []).length ? row.original.permissions.join(', ') : 'Default'}
            </span>
          ),
      },
      {
        accessorKey: 'isActive',
        header: 'Status',
        cell: ({ getValue }) => (
          <span className={getValue() ? 'text-xs font-medium text-emerald-600' : 'text-xs font-medium text-rose-600'}>
            {getValue() ? 'Active' : 'Disabled'}
          </span>
        ),
      },
      {
        accessorKey: 'lastLogin',
        header: 'Last login',
        cell: ({ getValue }) => <span className="text-xs">{getValue() ? formatDate(String(getValue())) : '—'}</span>,
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => (
          <div className="flex items-center justify-end gap-1">
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(row.original)} aria-label="Edit user">
              <Pencil className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => reset(row.original)}
              loading={busy === `reset-${row.original._id}`}
              aria-label="Reset password"
            >
              <KeyRound className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => toggle(row.original)}
              loading={busy === `toggle-${row.original._id}`}
              disabled={row.original._id === currentUserId}
              aria-label="Toggle account"
            >
              <Power className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-destructive"
              onClick={() => setDeleting(row.original)}
              disabled={row.original._id === currentUserId}
              aria-label="Delete user"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        ),
      },
    ],
    [busy, currentUserId]
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {users.length} staff account(s). Teacher, student and parent logins are created from their profiles.
        </p>
        <Button size="sm" onClick={openCreate}>
          <Plus className="h-4 w-4" /> Add account
        </Button>
      </div>

      <DataTable
        columns={columns}
        data={users}
        searchPlaceholder="Search staff accounts…"
        exportName="users"
        pageSize={10}
        emptyDescription="No staff accounts yet. Create an accountant or receptionist login."
      />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit account' : 'New staff account'}</DialogTitle>
            <DialogDescription>
              Only admin, accountant and receptionist accounts can be created here.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Name *</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Email *</Label>
              <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>{editing ? 'New password (optional)' : 'Password *'}</Label>
              <Input
                type="password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder={editing ? 'Leave blank to keep current' : 'Minimum 6 characters'}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Role</Label>
              <Select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                {ROLES.filter((role) => ['admin', 'accountant', 'receptionist'].includes(role.value)).map((role) => (
                  <option key={role.value} value={role.value}>
                    {role.label}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Phone</Label>
              <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <label className="flex items-end gap-2 pb-2 text-sm">
              <input
                type="checkbox"
                className="h-4 w-4"
                checked={form.isActive}
                onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
              />
              Active
            </label>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Permissions</Label>
              <div className="grid grid-cols-2 gap-1.5 rounded-md border p-3 sm:grid-cols-3">
                {ADMIN_PERMISSIONS.map((permission) => (
                  <label key={permission} className="flex items-center gap-2 text-xs capitalize">
                    <input
                      type="checkbox"
                      className="h-3.5 w-3.5"
                      checked={form.permissions.includes(permission)}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          permissions: e.target.checked
                            ? [...form.permissions, permission]
                            : form.permissions.filter((p) => p !== permission),
                        })
                      }
                    />
                    {permission}
                  </label>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">
                Admins always have full access. Leave blank to use the role defaults.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={submit} loading={busy === 'save'}>
              {editing ? 'Save changes' : 'Create account'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(deleting)} onOpenChange={(value) => !value && setDeleting(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Delete account?</DialogTitle>
            <DialogDescription>
              {deleting?.name} will no longer be able to sign in. Their historical records are kept.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleting(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={remove} loading={busy === 'delete'}>
              Delete account
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
