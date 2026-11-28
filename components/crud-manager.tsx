'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Controller, useForm } from 'react-hook-form';
import type { ColumnDef } from '@tanstack/react-table';
import { toast } from 'sonner';
import { Eye, Pencil, Plus, Trash2 } from 'lucide-react';
import { DataTable } from '@/components/data-table';
import { Button } from '@/components/ui/button';
import { Input, Select, Textarea } from '@/components/ui/input';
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
import { ImageUpload } from '@/components/forms/file-upload';
import { cn, formatCurrency, formatDate, formatNumber, toDateInput } from '@/lib/utils';
import type { ActionResult } from '@/types';

export type CrudFieldType =
  | 'text'
  | 'email'
  | 'tel'
  | 'number'
  | 'date'
  | 'textarea'
  | 'select'
  | 'multiselect'
  | 'checkbox'
  | 'password'
  | 'json'
  | 'image';

export interface CrudField {
  name: string;
  label: string;
  type?: CrudFieldType;
  options?: { label: string; value: string }[];
  placeholder?: string;
  help?: string;
  required?: boolean;
  defaultValue?: string | number | boolean;
  span?: 1 | 2;
  step?: string;
  min?: number;
  rows?: number;
  disabledOnEdit?: boolean;
}

export interface CrudColumn {
  key: string;
  header: string;
  type?: 'text' | 'badge' | 'date' | 'datetime' | 'currency' | 'number' | 'boolean' | 'array' | 'link';
  hrefPrefix?: string;
  subKey?: string;
  className?: string;
}

export interface CrudManagerProps {
  entity: string;
  rows: Record<string, any>[];
  columns: CrudColumn[];
  fields: CrudField[];
  createAction?: (fd: FormData) => Promise<ActionResult>;
  updateAction?: (fd: FormData) => Promise<ActionResult>;
  deleteAction?: (id: string) => Promise<ActionResult>;
  allowCreate?: boolean;
  allowEdit?: boolean;
  allowDelete?: boolean;
  searchPlaceholder?: string;
  exportName?: string;
  toolbar?: React.ReactNode;
  viewBasePath?: string;
  currency?: string;
  pageSize?: number;
  createLabel?: string;
  emptyDescription?: string;
}

function defaultsFor(fields: CrudField[]) {
  const values: Record<string, any> = {};
  for (const f of fields) {
    if (f.type === 'checkbox') values[f.name] = Boolean(f.defaultValue);
    else if (f.type === 'multiselect') values[f.name] = [];
    else values[f.name] = f.defaultValue ?? '';
  }
  return values;
}

function valuesFor(row: Record<string, any>, fields: CrudField[]) {
  const values: Record<string, any> = {};
  for (const f of fields) {
    const raw = row[f.name];
    if (f.type === 'checkbox') values[f.name] = Boolean(raw);
    else if (f.type === 'date') values[f.name] = toDateInput(raw);
    else if (f.type === 'multiselect') values[f.name] = Array.isArray(raw) ? raw.map(String) : [];
    else if (f.type === 'json') values[f.name] = raw ? JSON.stringify(raw, null, 2) : '';
    else values[f.name] = raw ?? '';
  }
  return values;
}

export function CrudManager({
  entity,
  rows,
  columns,
  fields,
  createAction,
  updateAction,
  deleteAction,
  allowCreate = true,
  allowEdit = true,
  allowDelete = true,
  searchPlaceholder,
  exportName,
  toolbar,
  viewBasePath,
  currency = 'PKR',
  pageSize = 10,
  createLabel,
  emptyDescription,
}: CrudManagerProps) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Record<string, any> | null>(null);
  const [deleting, setDeleting] = React.useState<Record<string, any> | null>(null);
  const [deleteLoading, setDeleteLoading] = React.useState(false);

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Record<string, any>>({ defaultValues: defaultsFor(fields) });

  const openCreate = () => {
    setEditing(null);
    reset(defaultsFor(fields));
    setOpen(true);
  };

  const openEdit = (row: Record<string, any>) => {
    setEditing(row);
    reset(valuesFor(row, fields));
    setOpen(true);
  };

  const onSubmit = handleSubmit(async (values) => {
    const action = editing ? updateAction : createAction;
    if (!action) return;
    const fd = new FormData();
    if (editing) fd.append('id', String(editing._id));
    for (const field of fields) {
      const value = values[field.name];
      if (field.type === 'checkbox') fd.append(field.name, value ? 'true' : 'false');
      else if (field.type === 'multiselect') fd.append(field.name, JSON.stringify(value ?? []));
      else if (value === undefined || value === null) fd.append(field.name, '');
      else fd.append(field.name, String(value));
    }
    const result = await action(fd);
    if (result.ok) {
      toast.success(result.message);
      setOpen(false);
      router.refresh();
    } else {
      toast.error(result.message);
      if (result.fieldErrors) {
        for (const [key, messages] of Object.entries(result.fieldErrors)) {
          if (fields.some((f) => f.name === key)) {
            setError(key, { type: 'server', message: messages[0] });
          }
        }
      }
    }
  });

  const confirmDelete = async () => {
    if (!deleting || !deleteAction) return;
    setDeleteLoading(true);
    const result = await deleteAction(String(deleting._id));
    setDeleteLoading(false);
    if (result.ok) {
      toast.success(result.message);
      setDeleting(null);
      router.refresh();
    } else {
      toast.error(result.message);
    }
  };

  const tableColumns = React.useMemo<ColumnDef<Record<string, any>, any>[]>(() => {
    const cols: ColumnDef<Record<string, any>, any>[] = columns.map((col) => ({
      accessorKey: col.key,
      header: col.header,
      cell: ({ row, getValue }) => {
        const value = getValue();
        const record = row.original;
        const sub = col.subKey ? record[col.subKey] : null;
        const main = (() => {
          if (value === null || value === undefined || value === '') return <span className="text-muted-foreground">—</span>;
          switch (col.type) {
            case 'badge':
              return <StatusBadge status={String(value)} />;
            case 'date':
              return formatDate(value as string);
            case 'datetime':
              return formatDate(value as string, true);
            case 'currency':
              return formatCurrency(Number(value), currency);
            case 'number':
              return formatNumber(Number(value));
            case 'boolean':
              return <StatusBadge status={value ? 'active' : 'inactive'} />;
            case 'array':
              return Array.isArray(value) ? value.filter(Boolean).join(', ') || '—' : String(value);
            case 'link':
              return (
                <Link
                  href={`${col.hrefPrefix ?? viewBasePath ?? '#'}/${record._id}`}
                  className="font-medium text-primary hover:underline"
                >
                  {String(value)}
                </Link>
              );
            default:
              return <span className="whitespace-nowrap">{String(value)}</span>;
          }
        })();
        return (
          <div className={cn('max-w-[280px]', col.className)}>
            <div className="truncate">{main}</div>
            {sub ? <div className="truncate text-xs text-muted-foreground">{String(sub)}</div> : null}
          </div>
        );
      },
    }));

    if ((updateAction && allowEdit) || (deleteAction && allowDelete) || viewBasePath) {
      cols.push({
        id: 'actions',
        header: '',
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex items-center justify-end gap-1">
            {viewBasePath ? (
              <Button asChild variant="ghost" size="icon" className="h-8 w-8">
                <Link href={`${viewBasePath}/${row.original._id}`} aria-label="View">
                  <Eye className="h-4 w-4" />
                </Link>
              </Button>
            ) : null}
            {updateAction && allowEdit ? (
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(row.original)} aria-label="Edit">
                <Pencil className="h-4 w-4" />
              </Button>
            ) : null}
            {deleteAction && allowDelete ? (
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-destructive hover:text-destructive"
                onClick={() => setDeleting(row.original)}
                aria-label="Delete"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            ) : null}
          </div>
        ),
      });
    }
    return cols;
  }, [columns, updateAction, deleteAction, allowEdit, allowDelete, viewBasePath, currency]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">{entity}</h2>
          <p className="text-xs text-muted-foreground">{rows.length} record(s)</p>
        </div>
        <div className="flex items-center gap-2">
          {toolbar}
          {createAction && allowCreate ? (
            <Button size="sm" onClick={openCreate}>
              <Plus className="h-4 w-4" /> {createLabel ?? `Add ${entity.replace(/s$/, '')}`}
            </Button>
          ) : null}
        </div>
      </div>

      <DataTable
        columns={tableColumns}
        data={rows}
        searchPlaceholder={searchPlaceholder ?? `Search ${entity.toLowerCase()}…`}
        exportName={exportName}
        pageSize={pageSize}
        onRowClick={viewBasePath ? (row) => router.push(`${viewBasePath}/${row._id}`) : undefined}
        emptyDescription={emptyDescription}
      />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className={cn(fields.length > 8 ? 'max-w-3xl' : 'max-w-xl')}>
          <DialogHeader>
            <DialogTitle>{editing ? `Edit ${entity.replace(/s$/, '')}` : `Add ${entity.replace(/s$/, '')}`}</DialogTitle>
            <DialogDescription>
              {editing ? 'Update the details below and save your changes.' : 'Fill in the details to create a new record.'}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={onSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {fields.map((field) => {
                const err = errors[field.name]?.message as string | undefined;
                const span = field.span === 2 || field.type === 'textarea' || field.type === 'json' ? 'sm:col-span-2' : '';
                return (
                  <div key={field.name} className={cn('space-y-1.5', span)}>
                    <Label htmlFor={`f-${field.name}`}>
                      {field.label}
                      {field.required ? <span className="ml-0.5 text-destructive">*</span> : null}
                    </Label>

                    {field.type === 'select' ? (
                      <Select id={`f-${field.name}`} {...register(field.name)} disabled={editing && field.disabledOnEdit}>
                        <option value="">Select…</option>
                        {field.options?.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </Select>
                    ) : field.type === 'textarea' ? (
                      <Textarea id={`f-${field.name}`} rows={field.rows ?? 3} placeholder={field.placeholder} {...register(field.name)} />
                    ) : field.type === 'multiselect' ? (
                      <Controller
                        control={control}
                        name={field.name}
                        render={({ field: controlled }) => {
                          const selected: string[] = Array.isArray(controlled.value) ? controlled.value : [];
                          return (
                            <div className="max-h-32 space-y-1 overflow-y-auto rounded-md border p-2 scrollbar-thin">
                              {field.options?.length ? (
                                field.options.map((o) => (
                                  <label key={o.value} className="flex items-center gap-2 text-sm">
                                    <input
                                      type="checkbox"
                                      className="h-4 w-4 rounded border-input"
                                      checked={selected.includes(o.value)}
                                      onChange={(e) => {
                                        controlled.onChange(
                                          e.target.checked
                                            ? [...selected, o.value]
                                            : selected.filter((v) => v !== o.value)
                                        );
                                      }}
                                    />
                                    {o.label}
                                  </label>
                                ))
                              ) : (
                                <p className="text-xs text-muted-foreground">No options available</p>
                              )}
                            </div>
                          );
                        }}
                      />
                    ) : field.type === 'checkbox' ? (
                      <Controller
                        control={control}
                        name={field.name}
                        render={({ field: controlled }) => (
                          <label className="flex h-9 items-center gap-2 rounded-md border px-3 text-sm">
                            <input
                              type="checkbox"
                              className="h-4 w-4 rounded border-input"
                              checked={Boolean(controlled.value)}
                              onChange={(e) => controlled.onChange(e.target.checked)}
                            />
                            Enable
                          </label>
                        )}
                      />
                    ) : field.type === 'image' ? (
                      <Controller
                        control={control}
                        name={field.name}
                        render={({ field: controlled }) => (
                          <ImageUpload value={controlled.value} onChange={controlled.onChange} label={field.label} />
                        )}
                      />
                    ) : field.type === 'json' ? (
                      <Textarea
                        id={`f-${field.name}`}
                        rows={field.rows ?? 5}
                        className="font-mono text-xs"
                        placeholder={field.placeholder}
                        {...register(field.name)}
                      />
                    ) : (
                      <Input
                        id={`f-${field.name}`}
                        type={field.type ?? 'text'}
                        step={field.step}
                        min={field.min}
                        placeholder={field.placeholder}
                        disabled={editing && field.disabledOnEdit}
                        {...register(field.name)}
                      />
                    )}

                    {err ? <p className="text-xs text-destructive">{err}</p> : null}
                    {field.help && !err ? <p className="text-xs text-muted-foreground">{field.help}</p> : null}
                  </div>
                );
              })}
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={isSubmitting}>
                {editing ? 'Save changes' : 'Create'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(value) => !value && setDeleting(null)}
        title={`Delete ${entity.replace(/s$/, '')}?`}
        description="This will remove the record from active lists. Historical data is retained for auditing."
        loading={deleteLoading}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
