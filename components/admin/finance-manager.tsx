'use client';

import * as React from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CrudManager, type CrudColumn, type CrudField } from '@/components/crud-manager';
import { Card, CardContent } from '@/components/ui/card';
import { createExpense, updateExpense, deleteExpense, createIncome, updateIncome, deleteIncome } from '@/actions/finance';
import { formatCurrency } from '@/lib/utils';

const expenseColumns: CrudColumn[] = [
  { key: 'title', header: 'Expense', subKey: 'paidTo' },
  { key: 'category', header: 'Category', type: 'badge' },
  { key: 'amount', header: 'Amount', type: 'currency' },
  { key: 'date', header: 'Date', type: 'date' },
  { key: 'method', header: 'Method', type: 'badge' },
  { key: 'reference', header: 'Reference' },
];

const expenseFields: CrudField[] = [
  { name: 'title', label: 'Title', required: true, placeholder: 'Electricity bill' },
  { name: 'category', label: 'Category', required: true, placeholder: 'Utilities' },
  { name: 'amount', label: 'Amount', type: 'number', min: 1, required: true },
  { name: 'date', label: 'Date', type: 'date' },
  {
    name: 'method',
    label: 'Payment method',
    type: 'select',
    defaultValue: 'cash',
    options: [
      { value: 'cash', label: 'Cash' },
      { value: 'bank', label: 'Bank' },
      { value: 'online', label: 'Online' },
      { value: 'cheque', label: 'Cheque' },
    ],
  },
  { name: 'paidTo', label: 'Paid to' },
  { name: 'reference', label: 'Reference' },
  { name: 'note', label: 'Note', type: 'textarea' },
];

const incomeColumns: CrudColumn[] = [
  { key: 'title', header: 'Income', subKey: 'source' },
  { key: 'category', header: 'Category', type: 'badge' },
  { key: 'amount', header: 'Amount', type: 'currency' },
  { key: 'date', header: 'Date', type: 'date' },
  { key: 'method', header: 'Method', type: 'badge' },
  { key: 'reference', header: 'Reference' },
];

const incomeFields: CrudField[] = [
  { name: 'title', label: 'Title', required: true, placeholder: 'Hall rent' },
  { name: 'category', label: 'Category', required: true, placeholder: 'Rental' },
  { name: 'amount', label: 'Amount', type: 'number', min: 1, required: true },
  { name: 'date', label: 'Date', type: 'date' },
  {
    name: 'method',
    label: 'Received via',
    type: 'select',
    defaultValue: 'cash',
    options: [
      { value: 'cash', label: 'Cash' },
      { value: 'bank', label: 'Bank' },
      { value: 'online', label: 'Online' },
      { value: 'cheque', label: 'Cheque' },
    ],
  },
  { name: 'source', label: 'Source' },
  { name: 'reference', label: 'Reference' },
  { name: 'note', label: 'Note', type: 'textarea' },
];

export function FinanceManager({
  expenses,
  incomes,
  totals,
  currency,
}: {
  expenses: Record<string, any>[];
  incomes: Record<string, any>[];
  totals: { fees: number; otherIncome: number; expenses: number; payroll: number };
  currency: string;
}) {
  const net = totals.fees + totals.otherIncome - totals.expenses - totals.payroll;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {[
          { label: 'Fee collected', value: totals.fees, tone: 'text-emerald-600' },
          { label: 'Other income', value: totals.otherIncome, tone: 'text-sky-600' },
          { label: 'Expenses', value: totals.expenses, tone: 'text-rose-600' },
          { label: 'Payroll paid', value: totals.payroll, tone: 'text-amber-600' },
          { label: 'Net position', value: net, tone: net >= 0 ? 'text-emerald-600' : 'text-rose-600' },
        ].map((item) => (
          <Card key={item.label}>
            <CardContent className="pt-4">
              <p className="text-xs text-muted-foreground">{item.label}</p>
              <p className={`mt-1 text-lg font-bold ${item.tone}`}>{formatCurrency(item.value, currency)}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Tabs defaultValue="expenses">
        <TabsList>
          <TabsTrigger value="expenses">Expenses ({expenses.length})</TabsTrigger>
          <TabsTrigger value="income">Other income ({incomes.length})</TabsTrigger>
        </TabsList>
        <TabsContent value="expenses" className="mt-4">
          <CrudManager
            entity="Expenses"
            rows={expenses}
            columns={expenseColumns}
            fields={expenseFields}
            createAction={createExpense}
            updateAction={updateExpense}
            deleteAction={deleteExpense}
            exportName="expenses"
            createLabel="Add expense"
            currency={currency}
            emptyDescription="Record utilities, rent, supplies and other school expenses."
          />
        </TabsContent>
        <TabsContent value="income" className="mt-4">
          <CrudManager
            entity="Income"
            rows={incomes}
            columns={incomeColumns}
            fields={incomeFields}
            createAction={createIncome}
            updateAction={updateIncome}
            deleteAction={deleteIncome}
            exportName="other-income"
            createLabel="Add income"
            currency={currency}
            emptyDescription="Record income that is not student fees."
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
