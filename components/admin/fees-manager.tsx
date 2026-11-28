'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Download, Plus, Receipt, Trash2, Wallet } from 'lucide-react';
import type { ColumnDef } from '@tanstack/react-table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DataTable } from '@/components/data-table';
import { CrudManager, type CrudColumn, type CrudField } from '@/components/crud-manager';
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
import {
  createFeeHead,
  updateFeeHead,
  deleteFeeHead,
  createFeeStructure,
  updateFeeStructure,
  deleteFeeStructure,
  generateVouchers,
  collectFee,
  waiveVoucher,
  deleteVoucher,
  getVoucherDetail,
} from '@/actions/fees';
import { downloadFeeReceipt, downloadVoucher } from '@/lib/pdf';
import { formatCurrency, formatDate } from '@/lib/utils';

interface Option {
  value: string;
  label: string;
}

export interface VoucherRow {
  _id: string;
  voucherNo: string;
  studentId: string;
  studentName: string;
  admissionNo: string;
  className: string;
  sectionName: string;
  periodLabel: string;
  total: number;
  paidAmount: number;
  dueDate: string;
  status: string;
  items: { head: string; amount: number }[];
  subtotal: number;
  discount: number;
  fine: number;
  arrears: number;
}

export function FeesManager({
  vouchers,
  classes,
  sections,
  years,
  heads,
  structures,
  school,
  currency,
}: {
  vouchers: VoucherRow[];
  classes: Option[];
  sections: (Option & { classId: string })[];
  years: Option[];
  heads: Record<string, any>[];
  structures: Record<string, any>[];
  school: Record<string, any>;
  currency: string;
}) {
  return (
    <Tabs defaultValue="vouchers">
      <TabsList className="flex-wrap">
        <TabsTrigger value="vouchers">Vouchers ({vouchers.length})</TabsTrigger>
        <TabsTrigger value="heads">Fee heads</TabsTrigger>
        <TabsTrigger value="structures">Fee structures</TabsTrigger>
      </TabsList>

      <TabsContent value="vouchers" className="mt-4">
        <VoucherBoard
          vouchers={vouchers}
          classes={classes}
          sections={sections}
          school={school}
          currency={currency}
        />
      </TabsContent>

      <TabsContent value="heads" className="mt-4">
        <CrudManager
          entity="Fee heads"
          rows={heads}
          columns={headColumns}
          fields={headFields}
          createAction={createFeeHead}
          updateAction={updateFeeHead}
          deleteAction={deleteFeeHead}
          exportName="fee-heads"
          createLabel="Add fee head"
          currency={currency}
          emptyDescription="Define fee heads such as tuition, transport and exam fee."
        />
      </TabsContent>

      <TabsContent value="structures" className="mt-4">
        <CrudManager
          entity="Fee structures"
          rows={structures}
          columns={structureColumns}
          fields={structureFields(classes, years)}
          createAction={createFeeStructure}
          updateAction={updateFeeStructure}
          deleteAction={deleteFeeStructure}
          exportName="fee-structures"
          createLabel="Add structure"
          currency={currency}
          emptyDescription="Set the monthly fee breakdown for each class."
        />
      </TabsContent>
    </Tabs>
  );
}

const headColumns: CrudColumn[] = [
  { key: 'name', header: 'Fee head', subKey: 'code' },
  { key: 'type', header: 'Type', type: 'badge' },
  { key: 'defaultAmount', header: 'Default amount', type: 'currency' },
  { key: 'isActive', header: 'Active', type: 'boolean' },
];

const headFields: CrudField[] = [
  { name: 'name', label: 'Fee head', required: true, placeholder: 'Tuition Fee' },
  { name: 'code', label: 'Code', placeholder: 'TUITION' },
  {
    name: 'type',
    label: 'Type',
    type: 'select',
    defaultValue: 'monthly',
    options: [
      { value: 'monthly', label: 'Monthly' },
      { value: 'oneTime', label: 'One time' },
      { value: 'term', label: 'Per term' },
      { value: 'annual', label: 'Annual' },
    ],
  },
  { name: 'defaultAmount', label: 'Default amount', type: 'number', min: 0, defaultValue: 0 },
  { name: 'description', label: 'Description', type: 'textarea' },
  { name: 'isActive', label: 'Active', type: 'checkbox', defaultValue: true },
];

const structureColumns: CrudColumn[] = [
  { key: 'className', header: 'Class' },
  { key: 'tuition', header: 'Tuition', type: 'currency' },
  { key: 'exam', header: 'Exam', type: 'currency' },
  { key: 'transport', header: 'Transport', type: 'currency' },
  { key: 'frequency', header: 'Frequency', type: 'badge' },
  { key: 'dueDay', header: 'Due day', type: 'number' },
];

function structureFields(classes: Option[], years: Option[]): CrudField[] {
  return [
    { name: 'classId', label: 'Class', type: 'select', required: true, options: classes },
    { name: 'academicYearId', label: 'Academic session', type: 'select', options: years },
    { name: 'tuition', label: 'Tuition fee', type: 'number', min: 0, defaultValue: 0 },
    { name: 'admission', label: 'Admission fee', type: 'number', min: 0, defaultValue: 0 },
    { name: 'exam', label: 'Exam fee', type: 'number', min: 0, defaultValue: 0 },
    { name: 'lab', label: 'Lab fee', type: 'number', min: 0, defaultValue: 0 },
    { name: 'library', label: 'Library fee', type: 'number', min: 0, defaultValue: 0 },
    { name: 'transport', label: 'Transport fee', type: 'number', min: 0, defaultValue: 0 },
    { name: 'misc', label: 'Miscellaneous', type: 'number', min: 0, defaultValue: 0 },
    {
      name: 'frequency',
      label: 'Frequency',
      type: 'select',
      defaultValue: 'monthly',
      options: [
        { value: 'monthly', label: 'Monthly' },
        { value: 'term', label: 'Per term' },
        { value: 'annual', label: 'Annual' },
      ],
    },
    { name: 'siblingDiscountPercent', label: 'Sibling discount %', type: 'number', min: 0, defaultValue: 0 },
    { name: 'lateFeePerDay', label: 'Late fee per day', type: 'number', min: 0, defaultValue: 50 },
    { name: 'dueDay', label: 'Due day of month', type: 'number', min: 1, defaultValue: 10 },
    { name: 'notes', label: 'Notes', type: 'textarea' },
  ];
}

function VoucherBoard({
  vouchers,
  classes,
  sections,
  school,
  currency,
}: {
  vouchers: VoucherRow[];
  classes: Option[];
  sections: (Option & { classId: string })[];
  school: Record<string, any>;
  currency: string;
}) {
  const router = useRouter();
  const [status, setStatus] = React.useState('all');
  const [classFilter, setClassFilter] = React.useState('');
  const [generateOpen, setGenerateOpen] = React.useState(false);
  const [collecting, setCollecting] = React.useState<VoucherRow | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [deleting, setDeleting] = React.useState<VoucherRow | null>(null);

  const [genClass, setGenClass] = React.useState('');
  const [genSection, setGenSection] = React.useState('');
  const [genMonth, setGenMonth] = React.useState(new Date().toISOString().slice(0, 7));
  const [genDue, setGenDue] = React.useState(
    new Date(new Date().getFullYear(), new Date().getMonth(), 10).toISOString().slice(0, 10)
  );
  const [includeArrears, setIncludeArrears] = React.useState(true);
  const [includeOneTime, setIncludeOneTime] = React.useState(false);

  const [amount, setAmount] = React.useState('');
  const [discount, setDiscount] = React.useState('0');
  const [fine, setFine] = React.useState('0');
  const [method, setMethod] = React.useState('cash');
  const [reference, setReference] = React.useState('');

  const filtered = vouchers.filter((v) => {
    if (status !== 'all' && v.status !== status) return false;
    if (classFilter && v.className !== classFilter) return false;
    return true;
  });

  const totals = filtered.reduce(
    (acc, v) => {
      acc.billed += v.total;
      acc.paid += v.paidAmount;
      return acc;
    },
    { billed: 0, paid: 0 }
  );

  const generate = async () => {
    setBusy(true);
    const fd = new FormData();
    fd.append('classId', genClass);
    fd.append('sectionId', genSection);
    fd.append('month', genMonth);
    fd.append('dueDate', genDue);
    fd.append('includeArrears', includeArrears ? 'true' : 'false');
    fd.append('includeOneTime', includeOneTime ? 'true' : 'false');
    const result = await generateVouchers(fd);
    setBusy(false);
    if (result.ok) {
      toast.success(result.message);
      setGenerateOpen(false);
      router.refresh();
    } else toast.error(result.message);
  };

  const openCollect = (voucher: VoucherRow) => {
    setCollecting(voucher);
    setAmount(String(Math.max(0, voucher.total - voucher.paidAmount)));
    setDiscount('0');
    setFine('0');
    setMethod('cash');
    setReference('');
  };

  const submitCollection = async () => {
    if (!collecting) return;
    setBusy(true);
    const fd = new FormData();
    fd.append('voucherId', collecting._id);
    fd.append('amount', amount);
    fd.append('discount', discount);
    fd.append('fine', fine);
    fd.append('method', method);
    fd.append('reference', reference);
    const result = await collectFee(fd);
    setBusy(false);
    if (result.ok) {
      toast.success(result.message);
      const receiptNo = (result.data as { receiptNo?: string })?.receiptNo;
      if (receiptNo) {
        const detail = await getVoucherDetail(collecting._id);
        downloadFeeReceipt({
          school: school as never,
          student: {
            firstName: detail.student?.firstName ?? '',
            lastName: detail.student?.lastName ?? '',
            admissionNo: detail.student?.admissionNo ?? '',
            rollNo: detail.student?.rollNo ?? '',
          },
          className: collecting.className,
          sectionName: collecting.sectionName,
          voucher: {
            voucherNo: detail.voucher.voucherNo,
            periodLabel: detail.voucher.periodLabel,
            dueDate: detail.voucher.dueDate,
            items: detail.voucher.items ?? [],
            subtotal: detail.voucher.subtotal,
            discount: detail.voucher.discount,
            fine: detail.voucher.fine,
            arrears: detail.voucher.arrears,
            total: detail.voucher.total,
            paidAmount: detail.voucher.paidAmount,
            status: detail.voucher.status,
          },
          payments: (detail.payments ?? []).map((p: Record<string, any>) => ({
            receiptNo: p.receiptNo,
            amount: p.amount,
            method: p.method,
            paidAt: p.paidAt,
          })),
        });
      }
      setCollecting(null);
      router.refresh();
    } else toast.error(result.message);
  };

  const waive = async (voucher: VoucherRow) => {
    setBusy(true);
    const result = await waiveVoucher(voucher._id);
    setBusy(false);
    if (result.ok) {
      toast.success(result.message);
      router.refresh();
    } else toast.error(result.message);
  };

  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    const result = await deleteVoucher(deleting._id);
    setBusy(false);
    if (result.ok) {
      toast.success(result.message);
      setDeleting(null);
      router.refresh();
    } else toast.error(result.message);
  };

  const columns = React.useMemo<ColumnDef<VoucherRow, any>[]>(
    () => [
      {
        accessorKey: 'voucherNo',
        header: 'Voucher',
        cell: ({ row }) => (
          <div>
            <p className="font-medium">{row.original.voucherNo}</p>
            <p className="text-xs text-muted-foreground">{row.original.periodLabel}</p>
          </div>
        ),
      },
      {
        accessorKey: 'studentName',
        header: 'Student',
        cell: ({ row }) => (
          <div>
            <p className="font-medium">{row.original.studentName}</p>
            <p className="text-xs text-muted-foreground">
              {row.original.admissionNo} · {row.original.className}
            </p>
          </div>
        ),
      },
      {
        accessorKey: 'total',
        header: 'Total',
        cell: ({ row }) => (
          <div>
            <p>{formatCurrency(row.original.total, currency)}</p>
            <p className="text-xs text-muted-foreground">
              Paid {formatCurrency(row.original.paidAmount, currency)}
            </p>
          </div>
        ),
      },
      { accessorKey: 'dueDate', header: 'Due', cell: ({ getValue }) => formatDate(String(getValue())) },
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
              onClick={() =>
                downloadVoucher({
                  school: school as never,
                  student: {
                    firstName: row.original.studentName.split(' ')[0] ?? '',
                    lastName: row.original.studentName.split(' ').slice(1).join(' '),
                    admissionNo: row.original.admissionNo,
                    rollNo: '',
                  },
                  className: row.original.className,
                  sectionName: row.original.sectionName,
                  voucher: {
                    voucherNo: row.original.voucherNo,
                    periodLabel: row.original.periodLabel,
                    dueDate: row.original.dueDate,
                    items: row.original.items,
                    subtotal: row.original.subtotal,
                    discount: row.original.discount,
                    fine: row.original.fine,
                    arrears: row.original.arrears,
                    total: row.original.total,
                    paidAmount: row.original.paidAmount,
                    status: row.original.status,
                  },
                })
              }
              aria-label="Download voucher"
            >
              <Download className="h-4 w-4" />
            </Button>
            {row.original.status !== 'paid' && row.original.status !== 'waived' ? (
              <Button size="sm" variant="outline" onClick={() => openCollect(row.original)}>
                <Receipt className="h-3.5 w-3.5" /> Collect
              </Button>
            ) : null}
            {row.original.status === 'unpaid' ? (
              <Button size="sm" variant="ghost" onClick={() => waive(row.original)} loading={busy}>
                Waive
              </Button>
            ) : null}
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-destructive"
              onClick={() => setDeleting(row.original)}
              aria-label="Delete voucher"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        ),
      },
    ],
    [busy, currency, school]
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-2">
          <div className="space-y-1">
            <Label className="text-xs">Status</Label>
            <Select className="h-8 w-32" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="all">All status</option>
              <option value="unpaid">Unpaid</option>
              <option value="partial">Partial</option>
              <option value="paid">Paid</option>
              <option value="waived">Waived</option>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Class</Label>
            <Select className="h-8 w-32" value={classFilter} onChange={(e) => setClassFilter(e.target.value)}>
              <option value="">All classes</option>
              {classes.map((c) => (
                <option key={c.value} value={c.label}>
                  {c.label}
                </option>
              ))}
            </Select>
          </div>
          <div className="rounded-md border px-3 py-1.5 text-xs">
            <span className="text-muted-foreground">Billed</span>{' '}
            <strong>{formatCurrency(totals.billed, currency)}</strong>
            <span className="mx-1 text-muted-foreground">·</span>
            <span className="text-muted-foreground">Paid</span>{' '}
            <strong className="text-emerald-600">{formatCurrency(totals.paid, currency)}</strong>
          </div>
        </div>
        <Button size="sm" onClick={() => setGenerateOpen(true)}>
          <Plus className="h-4 w-4" /> Generate vouchers
        </Button>
      </div>

      <DataTable
        columns={columns}
        data={filtered}
        searchPlaceholder="Search vouchers, students…"
        exportName="fee-vouchers"
        pageSize={10}
        emptyDescription="Generate monthly vouchers to start collecting fees."
      />

      <Dialog open={generateOpen} onOpenChange={setGenerateOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Generate fee vouchers</DialogTitle>
            <DialogDescription>
              Creates one voucher per active student for the selected month. Existing vouchers are skipped.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Class</Label>
              <Select
                value={genClass}
                onChange={(e) => {
                  setGenClass(e.target.value);
                  setGenSection('');
                }}
              >
                <option value="">All classes</option>
                {classes.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Section</Label>
              <Select value={genSection} onChange={(e) => setGenSection(e.target.value)}>
                <option value="">All sections</option>
                {sections
                  .filter((s) => !genClass || s.classId === genClass)
                  .map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Month</Label>
              <Input type="month" value={genMonth} onChange={(e) => setGenMonth(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Due date</Label>
              <Input type="date" value={genDue} onChange={(e) => setGenDue(e.target.value)} />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="h-4 w-4"
                checked={includeArrears}
                onChange={(e) => setIncludeArrears(e.target.checked)}
              />
              Include previous arrears
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="h-4 w-4"
                checked={includeOneTime}
                onChange={(e) => setIncludeOneTime(e.target.checked)}
              />
              Include one-time fees
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setGenerateOpen(false)}>
              Cancel
            </Button>
            <Button onClick={generate} loading={busy}>
              <Wallet className="h-4 w-4" /> Generate
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(collecting)} onOpenChange={(value) => !value && setCollecting(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Collect fee</DialogTitle>
            <DialogDescription>
              {collecting ? `${collecting.studentName} · ${collecting.periodLabel} · Balance ${formatCurrency(collecting.total - collecting.paidAmount, currency)}` : ''}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Amount received *</Label>
              <Input type="number" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Discount</Label>
              <Input type="number" min={0} value={discount} onChange={(e) => setDiscount(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Fine</Label>
              <Input type="number" min={0} value={fine} onChange={(e) => setFine(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Method</Label>
              <Select value={method} onChange={(e) => setMethod(e.target.value)}>
                <option value="cash">Cash</option>
                <option value="bank">Bank</option>
                <option value="online">Online</option>
                <option value="cheque">Cheque</option>
              </Select>
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Reference</Label>
              <Input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Transaction / cheque no." />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCollecting(null)}>
              Cancel
            </Button>
            <Button onClick={submitCollection} loading={busy}>
              Receive & print receipt
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(deleting)} onOpenChange={(value) => !value && setDeleting(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Delete voucher?</DialogTitle>
            <DialogDescription>
              Only vouchers without payments can be deleted. Use waive to write off a voucher with history.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleting(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={remove} loading={busy}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
