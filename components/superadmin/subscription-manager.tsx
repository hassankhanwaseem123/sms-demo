'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { CheckCircle2, Plus } from 'lucide-react';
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
import { createSubscription, updateSubscriptionPayment } from '@/actions/superadmin';
import { formatCurrency, formatDate } from '@/lib/utils';

export interface SubscriptionRow {
  _id: string;
  invoiceNo: string;
  schoolId: string;
  schoolName: string;
  planName: string;
  amount: number;
  startDate: string;
  endDate: string;
  status: string;
  paymentStatus: string;
  method: string;
  paidAt: string | null;
}

export function SubscriptionManager({
  rows,
  schools,
  plans,
}: {
  rows: SubscriptionRow[];
  schools: { value: string; label: string }[];
  plans: { value: string; label: string; price: number; durationDays: number }[];
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [schoolId, setSchoolId] = React.useState(schools[0]?.value ?? '');
  const [planId, setPlanId] = React.useState(plans[0]?.value ?? '');
  const [amount, setAmount] = React.useState(String(plans[0]?.price ?? 0));
  const [startDate, setStartDate] = React.useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = React.useState(
    new Date(Date.now() + (plans[0]?.durationDays ?? 30) * 86400000).toISOString().slice(0, 10)
  );
  const [paymentStatus, setPaymentStatus] = React.useState('paid');
  const [method, setMethod] = React.useState('online');
  const [reference, setReference] = React.useState('');

  const create = async () => {
    setBusy('create');
    const fd = new FormData();
    fd.append('schoolId', schoolId);
    fd.append('planId', planId);
    fd.append('amount', amount);
    fd.append('startDate', startDate);
    fd.append('endDate', endDate);
    fd.append('status', 'active');
    fd.append('paymentStatus', paymentStatus);
    fd.append('method', method);
    fd.append('transactionRef', reference);
    const result = await createSubscription(fd);
    setBusy(null);
    if (result.ok) {
      toast.success(result.message);
      setOpen(false);
      router.refresh();
    } else toast.error(result.message);
  };

  const mark = async (id: string, status: 'paid' | 'unpaid' | 'refunded') => {
    setBusy(id);
    const result = await updateSubscriptionPayment(id, status);
    setBusy(null);
    if (result.ok) {
      toast.success(result.message);
      router.refresh();
    } else toast.error(result.message);
  };

  const columns = React.useMemo<ColumnDef<SubscriptionRow, any>[]>(
    () => [
      { accessorKey: 'invoiceNo', header: 'Invoice' },
      {
        accessorKey: 'schoolName',
        header: 'School',
        cell: ({ row }) => (
          <div>
            <p className="font-medium">{row.original.schoolName}</p>
            <p className="text-xs text-muted-foreground">{row.original.planName}</p>
          </div>
        ),
      },
      { accessorKey: 'amount', header: 'Amount', cell: ({ getValue }) => formatCurrency(Number(getValue())) },
      {
        accessorKey: 'startDate',
        header: 'Period',
        cell: ({ row }) => (
          <span className="text-xs">
            {formatDate(row.original.startDate)} → {formatDate(row.original.endDate)}
          </span>
        ),
      },
      {
        accessorKey: 'paymentStatus',
        header: 'Payment',
        cell: ({ row }) => (
          <div>
            <StatusBadge status={row.original.paymentStatus} />
            {row.original.paidAt ? (
              <p className="mt-1 text-[10px] text-muted-foreground">{formatDate(row.original.paidAt)}</p>
            ) : null}
          </div>
        ),
      },
      { accessorKey: 'status', header: 'Status', cell: ({ getValue }) => <StatusBadge status={String(getValue())} /> },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) =>
          row.original.paymentStatus === 'paid' ? (
            <Button
              size="sm"
              variant="outline"
              onClick={() => mark(row.original._id, 'unpaid')}
              loading={busy === row.original._id}
            >
              Mark unpaid
            </Button>
          ) : (
            <Button size="sm" onClick={() => mark(row.original._id, 'paid')} loading={busy === row.original._id}>
              <CheckCircle2 className="h-4 w-4" /> Mark paid
            </Button>
          ),
      },
    ],
    [busy]
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">Subscription invoices</h2>
          <p className="text-xs text-muted-foreground">{rows.length} invoice(s)</p>
        </div>
        <Button size="sm" onClick={() => setOpen(true)} disabled={!schools.length || !plans.length}>
          <Plus className="h-4 w-4" /> Record subscription
        </Button>
      </div>

      <DataTable
        columns={columns}
        data={rows}
        searchPlaceholder="Search invoices, schools…"
        exportName="subscriptions"
        emptyDescription="Assign a plan from a school page or record a subscription here."
      />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Record subscription</DialogTitle>
            <DialogDescription>Creates an invoice and updates the school&apos;s plan and expiry.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label>School</Label>
              <Select value={schoolId} onChange={(e) => setSchoolId(e.target.value)}>
                {schools.map((school) => (
                  <option key={school.value} value={school.value}>
                    {school.label}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Plan</Label>
              <Select
                value={planId}
                onChange={(e) => {
                  setPlanId(e.target.value);
                  const plan = plans.find((p) => p.value === e.target.value);
                  if (plan) {
                    setAmount(String(plan.price));
                    setEndDate(new Date(Date.now() + plan.durationDays * 86400000).toISOString().slice(0, 10));
                  }
                }}
              >
                {plans.map((plan) => (
                  <option key={plan.value} value={plan.value}>
                    {plan.label}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Amount</Label>
              <Input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Payment</Label>
              <Select value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value)}>
                <option value="paid">Paid</option>
                <option value="unpaid">Unpaid</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Start</Label>
              <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>End</Label>
              <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Method</Label>
              <Select value={method} onChange={(e) => setMethod(e.target.value)}>
                <option value="online">Online</option>
                <option value="bank">Bank</option>
                <option value="cash">Cash</option>
                <option value="cheque">Cheque</option>
                <option value="card">Card</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Reference</Label>
              <Input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Txn / cheque no." />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={create} loading={busy === 'create'}>
              Save invoice
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
