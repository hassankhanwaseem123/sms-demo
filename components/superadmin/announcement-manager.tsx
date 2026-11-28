'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Megaphone, Pin, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input, Textarea } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EmptyState } from '@/components/ui/states';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { createPlatformAnnouncement, deletePlatformAnnouncement } from '@/actions/superadmin';
import { formatDate } from '@/lib/utils';

export interface AnnouncementRow {
  _id: string;
  title: string;
  body: string;
  isPinned: boolean;
  publishedAt: string;
  expiresAt: string | null;
}

export function AnnouncementManager({ rows }: { rows: AnnouncementRow[] }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [deleting, setDeleting] = React.useState<AnnouncementRow | null>(null);
  const [title, setTitle] = React.useState('');
  const [body, setBody] = React.useState('');
  const [pinned, setPinned] = React.useState(false);
  const [expiresAt, setExpiresAt] = React.useState('');

  const publish = async () => {
    setBusy(true);
    const fd = new FormData();
    fd.append('title', title);
    fd.append('body', body);
    fd.append('isPinned', pinned ? 'true' : 'false');
    fd.append('expiresAt', expiresAt);
    const result = await createPlatformAnnouncement(fd);
    setBusy(false);
    if (result.ok) {
      toast.success(result.message);
      setOpen(false);
      setTitle('');
      setBody('');
      setPinned(false);
      setExpiresAt('');
      router.refresh();
    } else toast.error(result.message);
  };

  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    const result = await deletePlatformAnnouncement(deleting._id);
    setBusy(false);
    if (result.ok) {
      toast.success(result.message);
      setDeleting(null);
      router.refresh();
    } else toast.error(result.message);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">Platform announcements</h2>
          <p className="text-xs text-muted-foreground">
            Shown to every school administrator on their dashboard and communication page.
          </p>
        </div>
        <Button size="sm" onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" /> New announcement
        </Button>
      </div>

      {rows.length ? (
        <div className="grid gap-3 md:grid-cols-2">
          {rows.map((row) => (
            <div key={row._id} className="rounded-xl border bg-card p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 font-medium">
                    {row.isPinned ? <Pin className="h-3.5 w-3.5 text-amber-500" /> : null}
                    <span className="truncate">{row.title}</span>
                  </p>
                  <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">{row.body}</p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 shrink-0 text-destructive"
                  onClick={() => setDeleting(row)}
                  aria-label="Delete announcement"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
              <div className="mt-3 flex items-center gap-2 text-[11px] text-muted-foreground">
                <span>{formatDate(row.publishedAt, true)}</span>
                {row.isPinned ? <Badge variant="warning">Pinned</Badge> : null}
                {row.expiresAt ? <Badge variant="outline">Expires {formatDate(row.expiresAt)}</Badge> : null}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={Megaphone}
          title="No announcements yet"
          description="Publish product updates, maintenance windows or policy changes to all schools."
          action={
            <Button size="sm" onClick={() => setOpen(true)}>
              <Plus className="h-4 w-4" /> New announcement
            </Button>
          }
        />
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Publish announcement</DialogTitle>
            <DialogDescription>Visible to all school admins on the platform.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Title *</Label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Scheduled maintenance" />
            </div>
            <div className="space-y-1.5">
              <Label>Message *</Label>
              <Textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                rows={5}
                placeholder="Describe the update…"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Expires on</Label>
                <Input type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} />
              </div>
              <label className="flex items-center gap-2 self-end pb-2 text-sm">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-input"
                  checked={pinned}
                  onChange={(e) => setPinned(e.target.checked)}
                />
                Pin to top
              </label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={publish} loading={busy} disabled={!title.trim() || !body.trim()}>
              Publish
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(value) => !value && setDeleting(null)}
        title="Delete announcement?"
        description="It will disappear from every school dashboard."
        loading={busy}
        onConfirm={remove}
      />
    </div>
  );
}
