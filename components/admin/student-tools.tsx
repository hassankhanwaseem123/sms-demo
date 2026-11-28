'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { ArrowUpRight, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input, Select, Textarea } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { importStudents, promoteStudents } from '@/actions/students';

interface Option {
  value: string;
  label: string;
}

const SAMPLE = `firstName,lastName,gender,dob,guardianName,guardianPhone,email
Ali,Khan,male,2012-04-18,Imran Khan,+92 300 1234567,
Sara,Ahmed,female,2011-09-02,Ahmed Raza,+92 301 7654321,`;

function parseCsv(text: string) {
  const lines = text.trim().split(/\r?\n/).filter(Boolean);
  if (lines.length < 2) return [];
  const headers = lines[0].split(',').map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const cells = line.split(',').map((c) => c.trim());
    const row: Record<string, string> = {};
    headers.forEach((header, index) => {
      row[header] = cells[index] ?? '';
    });
    return row;
  });
}

export function StudentTools({ classes }: { classes: Option[] }) {
  const router = useRouter();
  const [promoteOpen, setPromoteOpen] = React.useState(false);
  const [importOpen, setImportOpen] = React.useState(false);
  const [busy, setBusy] = React.useState(false);

  const [fromClassId, setFromClassId] = React.useState('');
  const [toClassId, setToClassId] = React.useState('');

  const [importClassId, setImportClassId] = React.useState('');
  const [csv, setCsv] = React.useState('');

  const promote = async () => {
    setBusy(true);
    const fd = new FormData();
    fd.append('fromClassId', fromClassId);
    fd.append('toClassId', toClassId);
    const result = await promoteStudents(fd);
    setBusy(false);
    if (result.ok) {
      toast.success(result.message);
      setPromoteOpen(false);
      router.refresh();
    } else toast.error(result.message);
  };

  const runImport = async () => {
    const rows = parseCsv(csv);
    if (!rows.length) return toast.error('Paste CSV data with a header row');
    setBusy(true);
    const fd = new FormData();
    fd.append('classId', importClassId);
    fd.append('rows', JSON.stringify(rows));
    const result = await importStudents(fd);
    setBusy(false);
    if (result.ok) {
      toast.success(result.message);
      const errors = (result.data as { errors?: string[] } | undefined)?.errors;
      if (errors?.length) errors.forEach((e) => toast.error(e));
      setImportOpen(false);
      setCsv('');
      router.refresh();
    } else toast.error(result.message);
  };

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setPromoteOpen(true)}>
        <ArrowUpRight className="h-4 w-4" /> Promote
      </Button>
      <Button variant="outline" size="sm" onClick={() => setImportOpen(true)}>
        <Upload className="h-4 w-4" /> Import CSV
      </Button>

      <Dialog open={promoteOpen} onOpenChange={setPromoteOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Promote students</DialogTitle>
            <DialogDescription>
              Move every active student of one class to the next class. Roll numbers are cleared so they can be reassigned.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>From class</Label>
              <Select value={fromClassId} onChange={(e) => setFromClassId(e.target.value)}>
                <option value="">Select class…</option>
                {classes.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>To class</Label>
              <Select value={toClassId} onChange={(e) => setToClassId(e.target.value)}>
                <option value="">Select class…</option>
                {classes.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPromoteOpen(false)}>
              Cancel
            </Button>
            <Button onClick={promote} loading={busy} disabled={!fromClassId || !toClassId}>
              Promote
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Import students from CSV</DialogTitle>
            <DialogDescription>
              Paste rows with a header line. Admission numbers and login accounts are generated automatically.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Class</Label>
              <Select value={importClassId} onChange={(e) => setImportClassId(e.target.value)}>
                <option value="">Select class…</option>
                {classes.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>CSV data</Label>
              <Textarea
                value={csv}
                onChange={(e) => setCsv(e.target.value)}
                rows={9}
                className="font-mono text-xs"
                placeholder={SAMPLE}
              />
              <p className="text-xs text-muted-foreground">
                Required column: firstName. Optional: lastName, gender, dob, guardianName, guardianPhone, email.
              </p>
            </div>
            <div className="flex gap-2">
              <Input type="file" accept=".csv,text/csv" onChange={async (e) => {
                const file = e.target.files?.[0];
                if (file) setCsv(await file.text());
              }} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setImportOpen(false)}>
              Cancel
            </Button>
            <Button onClick={runImport} loading={busy} disabled={!importClassId || !csv.trim()}>
              Import
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
