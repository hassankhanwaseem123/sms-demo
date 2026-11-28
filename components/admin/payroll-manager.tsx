'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Banknote, Download, Plus } from 'lucide-react';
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
import { generateSalaries, markSalaryPaid, deleteSalary } from '@/actions/finance';
import { downloadPayslip } from '@/lib/pdf';
import { formatCurrency, formatDate } from '@/lib/utils';

export interface SalaryRow {
  _id: string;
  staffName: string;
  staffType: string;
  month: string;
  basic: number;
  allowances: number;
  bonus: number;
  deductions: number;
  net: number;
  status: string;
  paidAt: string | null;
}

export function PayrollManager({ rows, school }: { rows: SalaryRow[]; school: Record<string, any> }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [month, setMonth] = React.useState(new Date().toISOString().slice(0, 7));
  const [staffType, setStaffType] = React.useState('all');
  const [bonusPercent, setBonusPercent] = React.useState('0');
  const currency = school?.settings?.currency ?? 'PKR';

  const generate = async () => {
    setBusy('generate');
    const fd = new FormData();
    fd.append('month', month);
    fd.append('staffType', staffType);
    fd.append('bonusPercent', bonusPercent);
    const result = await generateSalaries(fd);
    setBusy(null);
    if (result.ok) {
      toast.success(result.message);
      setOpen(false);
      router.refresh();
    } else toast.error(result.message);
  };

  const markPaid = async (row: SalaryRow) => {
    setBusy(row._id);
    const result = await markSalaryPaid(row._id);
    setBusy(null);
    if (result.ok) {
      toast.success(result.message);
      router.refresh();
    } else toast.error(result.message);
  };

  const remove = async (row: SalaryRow) => {
    setBusy(`del-${row._id}`);
    const result = await deleteSalary(row._id);
    setBusy(null);
    if (result.ok) {
      toast.success(result.message);
      router.refresh();
    } else toast.error(result.message);
  };

  const columns = React.useMemo<ColumnDef<SalaryRow, any>[]>(
    () => [
      {
        accessorKey: 'staffName',
        header: 'Employee',
        cell: ({ row }) => (
          <div>
            <p className="font-medium">{row.original.staffName}</p>
            <p className="text-xs capitalize text-muted-foreground">{row.original.staffType}</p>
          </div>
        ),
      },
      { accessorKey: 'month', header: 'Month' },
      { accessorKey: 'basic', header: 'Basic', cell: ({ getValue }) => formatCurrency(Number(getValue()), currency) },
      { accessorKey: 'allowances', header: 'Allowances', cell: ({ getValue }) => formatCurrency(Number(getValue()), currency) },
      { accessorKey: 'deductions', header: 'Deductions', cell: ({ getValue }) => formatCurrency(Number(getValue()), currency) },
      { accessorKey: 'net', header: 'Net pay', cell: ({ getValue }) => <strong>{formatCurrency(Number(getValue()), currency)}</strong> },
      { accessorKey: 'status', header: 'Status', cell: ({ getValue }) => <StatusBadge status={String(getValue())} /> },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => (
          <div className="flex items-center justify-end gap-1">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              aria-label="Download payslip"
              onClick={() =>
                downloadPayslip({
                  school: school as never,
                  salary: {
                    staffName: row.original.staffName,
                    month: row.original.month,
                    basic: row.original.basic,
                    allowances: row.original.allowances,
                    bonus: row.original.bonus,
                    deductions: row.original.deductions,
                    net: row.original.net,
                    status: row.original.status,
                    paidAt: row.original.paidAt,
                  },
                  designation: row.original.staffType,
                })
              }
            >
              <Download className="h-4 w-4" />
            </Button>
            {row.original.status === 'pending' ? (
              <Button size="sm" onClick={() => markPaid(row.original)} loading={busy === row.original._id}>
                Mark paid
              </Button>
            ) : (
              <span className="text-xs text-muted-foreground">{row.original.paidAt ? formatDate(row.original.paidAt) : '—'}</span>
            )}
            <Button
              variant="ghost"
              size="sm"
              className="text-destructive"
              onClick={() => remove(row.original)}
              loading={busy === `del-${row.original._id}`}
            >
              Delete
            </Button>
          </div>
        ),
      },
    ],
    [busy, currency, school]
  );

  const totals = rows.reduce(
    (acc, row) => {
      acc.net += row.net;
      if (row.status === 'paid') acc.paid += row.net;
      return acc;
    },
    { net: 0, paid: 0 }
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-3 text-sm">
          <span className="rounded-md border px-3 py-1.5">
            Payroll <strong>{formatCurrency(totals.net, currency)}</strong>
          </span>
          <span className="rounded-md border px-3 py-1.5">
            Paid <strong className="text-emerald-600">{formatCurrency(totals.paid, currency)}</strong>
          </span>
          <span className="rounded-md border px-3 py-1.5">
            Pending <strong className="text-amber-600">{formatCurrency(totals.net - totals.paid, currency)}</strong>
          </span>
        </div>
        <Button size="sm" onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" /> Generate payroll
        </Button>
      </div>

      <DataTable
        columns={columns}
        data={rows}
        searchPlaceholder="Search payroll by employee or month…"
        exportName="payroll"
        pageSize={12}
        emptyDescription="Generate a monthly payroll run to create salary records and payslips."
      />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Generate payroll</DialogTitle>
            <DialogDescription>
              Creates salary records and payslips for active staff. Existing paid records are skipped.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Month</Label>
              <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Include</Label>
              <Select value={staffType} onChange={(e) => setStaffType(e.target.value)}>
                <option value="all">Teachers & staff</option>
                <option value="teacher">Teachers only</option>
                <option value="staff">Staff only</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Bonus (% of basic)</Label>
              <Input type="number" min={0} value={bonusPercent} onChange={(e) => setBonusPercent(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={generate} loading={busy === 'generate'}>
              <Banknote className="h-4 w-4" /> Generate
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
