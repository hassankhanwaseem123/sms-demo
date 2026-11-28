'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { BookOpen, Plus } from 'lucide-react';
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
import { createBook, updateBook, deleteBook, issueBook, returnBook, markBookLost } from '@/actions/library';
import { formatDate } from '@/lib/utils';

interface Option {
  value: string;
  label: string;
}

export interface IssueRow {
  _id: string;
  bookTitle: string;
  borrowerName: string;
  borrowerType: string;
  issueDate: string;
  dueDate: string;
  status: string;
  fine: number;
}

const bookColumns: CrudColumn[] = [
  { key: 'title', header: 'Book', subKey: 'author' },
  { key: 'category', header: 'Category' },
  { key: 'isbn', header: 'ISBN' },
  { key: 'copiesAvailable', header: 'Available', type: 'number' },
  { key: 'copiesTotal', header: 'Total', type: 'number' },
  { key: 'isActive', header: 'Active', type: 'boolean' },
];

const bookFields: CrudField[] = [
  { name: 'title', label: 'Title', required: true, span: 2 },
  { name: 'author', label: 'Author' },
  { name: 'isbn', label: 'ISBN' },
  { name: 'category', label: 'Category', defaultValue: 'General' },
  { name: 'publisher', label: 'Publisher' },
  { name: 'copiesTotal', label: 'Total copies', type: 'number', min: 1, defaultValue: 1 },
  { name: 'shelf', label: 'Shelf' },
  { name: 'price', label: 'Price', type: 'number', min: 0, defaultValue: 0 },
  { name: 'isActive', label: 'Active', type: 'checkbox', defaultValue: true },
];

export function LibraryManager({
  books,
  issues,
  students,
  teachers,
  currency,
}: {
  books: Record<string, any>[];
  issues: IssueRow[];
  students: Option[];
  teachers: Option[];
  currency: string;
}) {
  return (
    <Tabs defaultValue="catalogue">
      <TabsList>
        <TabsTrigger value="catalogue">Catalogue ({books.length})</TabsTrigger>
        <TabsTrigger value="issues">Issued books ({issues.length})</TabsTrigger>
      </TabsList>
      <TabsContent value="catalogue" className="mt-4">
        <CrudManager
          entity="Books"
          rows={books}
          columns={bookColumns}
          fields={bookFields}
          createAction={createBook}
          updateAction={updateBook}
          deleteAction={deleteBook}
          exportName="library-books"
          createLabel="Add book"
          currency={currency}
          emptyDescription="Add books to the library catalogue."
        />
      </TabsContent>
      <TabsContent value="issues" className="mt-4">
        <IssueBoard issues={issues} books={books} students={students} teachers={teachers} />
      </TabsContent>
    </Tabs>
  );
}

function IssueBoard({
  issues,
  books,
  students,
  teachers,
}: {
  issues: IssueRow[];
  books: Record<string, any>[];
  students: Option[];
  teachers: Option[];
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [bookId, setBookId] = React.useState('');
  const [borrowerType, setBorrowerType] = React.useState('student');
  const [borrowerId, setBorrowerId] = React.useState('');
  const [dueDate, setDueDate] = React.useState(new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10));
  const [remarks, setRemarks] = React.useState('');

  const availableBooks = books.filter((b) => Number(b.copiesAvailable) > 0 && b.isActive !== false);

  const issue = async () => {
    setBusy('issue');
    const fd = new FormData();
    fd.append('bookId', bookId);
    fd.append('borrowerType', borrowerType);
    fd.append('borrowerId', borrowerId);
    fd.append('dueDate', dueDate);
    fd.append('remarks', remarks);
    const result = await issueBook(fd);
    setBusy(null);
    if (result.ok) {
      toast.success(result.message);
      setOpen(false);
      setBookId('');
      setBorrowerId('');
      router.refresh();
    } else toast.error(result.message);
  };

  const act = async (id: string, action: 'return' | 'lost') => {
    setBusy(id);
    const result = action === 'return' ? await returnBook(id) : await markBookLost(id);
    setBusy(null);
    if (result.ok) {
      toast.success(result.message);
      router.refresh();
    } else toast.error(result.message);
  };

  const columns = React.useMemo<ColumnDef<IssueRow, any>[]>(
    () => [
      {
        accessorKey: 'bookTitle',
        header: 'Book',
        cell: ({ row }) => (
          <div>
            <p className="font-medium">{row.original.bookTitle}</p>
            <p className="text-xs capitalize text-muted-foreground">{row.original.borrowerType}</p>
          </div>
        ),
      },
      { accessorKey: 'borrowerName', header: 'Borrower' },
      { accessorKey: 'issueDate', header: 'Issued', cell: ({ getValue }) => formatDate(String(getValue())) },
      { accessorKey: 'dueDate', header: 'Due', cell: ({ getValue }) => formatDate(String(getValue())) },
      { accessorKey: 'fine', header: 'Fine', cell: ({ getValue }) => (Number(getValue()) ? String(getValue()) : '—') },
      { accessorKey: 'status', header: 'Status', cell: ({ getValue }) => <StatusBadge status={String(getValue())} /> },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) =>
          row.original.status === 'issued' || row.original.status === 'overdue' ? (
            <div className="flex items-center justify-end gap-1">
              <Button size="sm" variant="outline" onClick={() => act(row.original._id, 'return')} loading={busy === row.original._id}>
                Return
              </Button>
              <Button size="sm" variant="ghost" className="text-destructive" onClick={() => act(row.original._id, 'lost')}>
                Lost
              </Button>
            </div>
          ) : (
            <span className="text-xs text-muted-foreground">Closed</span>
          ),
      },
    ],
    [busy]
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{issues.length} issue record(s)</p>
        <Button size="sm" onClick={() => setOpen(true)} disabled={!availableBooks.length}>
          <Plus className="h-4 w-4" /> Issue book
        </Button>
      </div>

      <DataTable
        columns={columns}
        data={issues}
        searchPlaceholder="Search by book or borrower…"
        exportName="book-issues"
        pageSize={10}
        emptyDescription="No books issued yet."
      />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Issue a book</DialogTitle>
            <DialogDescription>Choose an available copy and set the return date.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Book</Label>
              <Select value={bookId} onChange={(e) => setBookId(e.target.value)}>
                <option value="">Select book…</option>
                {availableBooks.map((book) => (
                  <option key={book._id} value={book._id}>
                    {book.title} ({book.copiesAvailable} available)
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Borrower type</Label>
              <Select
                value={borrowerType}
                onChange={(e) => {
                  setBorrowerType(e.target.value);
                  setBorrowerId('');
                }}
              >
                <option value="student">Student</option>
                <option value="teacher">Teacher</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Borrower</Label>
              <Select value={borrowerId} onChange={(e) => setBorrowerId(e.target.value)}>
                <option value="">Select…</option>
                {(borrowerType === 'student' ? students : teachers).map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Due date</Label>
              <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Remarks</Label>
              <Input value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Optional" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={issue} loading={busy === 'issue'} disabled={!bookId || !borrowerId}>
              <BookOpen className="h-4 w-4" /> Issue
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
