'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { IdCard, KeyRound, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/input';
import { FileUpload } from '@/components/forms/file-upload';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  addStudentDocument,
  removeStudentDocument,
  resetStudentPassword,
  setStudentStatus,
} from '@/actions/students';
import { downloadIdCard } from '@/lib/pdf';

interface DocumentItem {
  name: string;
  url: string;
  uploadedAt?: string;
}

export function StudentDetailActions({
  studentId,
  status,
  documents,
  school,
  student,
  className,
  sectionName,
}: {
  studentId: string;
  status: string;
  documents: DocumentItem[];
  school: Record<string, unknown>;
  student: Record<string, unknown>;
  className: string;
  sectionName: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);
  const [password, setPassword] = React.useState('');
  const [passwordOpen, setPasswordOpen] = React.useState(false);
  const [docOpen, setDocOpen] = React.useState(false);
  const [docName, setDocName] = React.useState('');
  const [docUrl, setDocUrl] = React.useState('');

  const reset = async () => {
    setBusy(true);
    const result = await resetStudentPassword(studentId);
    setBusy(false);
    if (result.ok) {
      setPassword((result.data as { password: string }).password);
      setPasswordOpen(true);
    } else toast.error(result.message);
  };

  const changeStatus = async (next: string) => {
    setBusy(true);
    const result = await setStudentStatus(studentId, next as 'active');
    setBusy(false);
    if (result.ok) {
      toast.success(result.message);
      router.refresh();
    } else toast.error(result.message);
  };

  const addDocument = async () => {
    setBusy(true);
    const fd = new FormData();
    fd.append('studentId', studentId);
    fd.append('name', docName || 'Document');
    fd.append('url', docUrl);
    const result = await addStudentDocument(fd);
    setBusy(false);
    if (result.ok) {
      toast.success(result.message);
      setDocOpen(false);
      setDocName('');
      setDocUrl('');
      router.refresh();
    } else toast.error(result.message);
  };

  const removeDocument = async (url: string) => {
    setBusy(true);
    const result = await removeStudentDocument(studentId, url);
    setBusy(false);
    if (result.ok) {
      toast.success(result.message);
      router.refresh();
    } else toast.error(result.message);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={() =>
            downloadIdCard({
              school: school as never,
              student: student as never,
              className,
              sectionName,
            })
          }
        >
          <IdCard className="h-4 w-4" /> ID card
        </Button>
        <Button size="sm" variant="outline" onClick={reset} loading={busy}>
          <KeyRound className="h-4 w-4" /> Reset password
        </Button>
        <Button size="sm" variant="outline" onClick={() => setDocOpen(true)}>
          <Plus className="h-4 w-4" /> Add document
        </Button>
        <div className="flex items-center gap-2">
          <Label className="text-xs text-muted-foreground">Status</Label>
          <Select
            className="h-8 w-36"
            value={status}
            onChange={(e) => changeStatus(e.target.value)}
            disabled={busy}
          >
            {['active', 'left', 'graduated', 'transferred', 'suspended'].map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {documents.length ? (
        <div className="space-y-2">
          {documents.map((doc) => (
            <div key={doc.url} className="flex items-center justify-between rounded-lg border p-2.5 text-sm">
              <a href={doc.url} target="_blank" rel="noreferrer" className="truncate text-primary hover:underline">
                {doc.name}
              </a>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-destructive"
                onClick={() => removeDocument(doc.url)}
                aria-label="Remove document"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">No documents uploaded.</p>
      )}

      <Dialog open={passwordOpen} onOpenChange={setPasswordOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Password reset</DialogTitle>
            <DialogDescription>Share this temporary password with the student.</DialogDescription>
          </DialogHeader>
          <code className="rounded-md border bg-muted p-3 text-center font-mono text-lg">{password}</code>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                navigator.clipboard?.writeText(password);
                toast.success('Copied');
              }}
            >
              Copy
            </Button>
            <Button onClick={() => setPasswordOpen(false)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={docOpen} onOpenChange={setDocOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Attach document</DialogTitle>
            <DialogDescription>Birth certificate, previous report card, CNIC copy, etc.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Document name</Label>
              <Input value={docName} onChange={(e) => setDocName(e.target.value)} placeholder="Birth certificate" />
            </div>
            <div className="space-y-1.5">
              <Label>File</Label>
              <FileUpload value={docUrl} onChange={setDocUrl} label="Upload document" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDocOpen(false)}>
              Cancel
            </Button>
            <Button onClick={addDocument} loading={busy} disabled={!docUrl}>
              Attach
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
