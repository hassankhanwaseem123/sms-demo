'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { signIn } from 'next-auth/react';
import { toast } from 'sonner';
import { CalendarPlus, KeyRound, Power, PowerOff, UserCog } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  activateSchool,
  adminResetSchoolPassword,
  createSubscription,
  deleteSchool,
  impersonateSchoolAdmin,
  suspendSchool,
} from '@/actions/superadmin';

export function SchoolDetailActions({
  schoolId,
  schoolName,
  isActive,
  plans,
}: {
  schoolId: string;
  schoolName: string;
  isActive: boolean;
  plans: { value: string; label: string; price: number }[];
}) {
  const router = useRouter();
  const [busy, setBusy] = React.useState<string | null>(null);
  const [planOpen, setPlanOpen] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [passwordOpen, setPasswordOpen] = React.useState(false);
  const [password, setPassword] = React.useState('');
  const [planId, setPlanId] = React.useState(plans[0]?.value ?? '');
  const [amount, setAmount] = React.useState(String(plans[0]?.price ?? 0));
  const [startDate, setStartDate] = React.useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = React.useState(new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10));

  const impersonate = async () => {
    setBusy('impersonate');
    const result = await impersonateSchoolAdmin(schoolId);
    if (!result.ok) {
      toast.error(result.message);
      setBusy(null);
      return;
    }
    const signInResult = await signIn('impersonate', {
      token: (result.data as { token: string }).token,
      redirect: false,
    });
    setBusy(null);
    if (signInResult?.error) return toast.error('Impersonation failed');
    toast.success('Signed in as school admin');
    router.push('/admin');
    router.refresh();
  };

  const toggleStatus = async () => {
    setBusy('status');
    const result = isActive ? await suspendSchool(schoolId) : await activateSchool(schoolId);
    setBusy(null);
    if (result.ok) {
      toast.success(result.message);
      router.refresh();
    } else toast.error(result.message);
  };

  const resetPassword = async () => {
    setBusy('password');
    const result = await adminResetSchoolPassword(schoolId);
    setBusy(null);
    if (result.ok) {
      setPassword((result.data as { password: string }).password);
      setPasswordOpen(true);
    } else toast.error(result.message);
  };

  const assignPlan = async () => {
    setBusy('plan');
    const fd = new FormData();
    fd.append('schoolId', schoolId);
    fd.append('planId', planId);
    fd.append('amount', amount);
    fd.append('startDate', startDate);
    fd.append('endDate', endDate);
    fd.append('status', 'active');
    fd.append('paymentStatus', 'paid');
    fd.append('method', 'online');
    const result = await createSubscription(fd);
    setBusy(null);
    if (result.ok) {
      toast.success(result.message);
      setPlanOpen(false);
      router.refresh();
    } else toast.error(result.message);
  };

  const remove = async () => {
    setBusy('delete');
    const result = await deleteSchool(schoolId);
    setBusy(null);
    if (result.ok) {
      toast.success(result.message);
      router.push('/superadmin/schools');
      router.refresh();
    } else toast.error(result.message);
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button size="sm" onClick={() => setPlanOpen(true)}>
        <CalendarPlus className="h-4 w-4" /> Assign plan
      </Button>
      <Button size="sm" variant="outline" onClick={impersonate} loading={busy === 'impersonate'}>
        <UserCog className="h-4 w-4" /> Login as admin
      </Button>
      <Button size="sm" variant="outline" onClick={toggleStatus} loading={busy === 'status'}>
        {isActive ? <PowerOff className="h-4 w-4" /> : <Power className="h-4 w-4" />}
        {isActive ? 'Suspend' : 'Activate'}
      </Button>
      <Button size="sm" variant="outline" onClick={resetPassword} loading={busy === 'password'}>
        <KeyRound className="h-4 w-4" /> Reset admin password
      </Button>
      <Button size="sm" variant="destructive" onClick={() => setDeleteOpen(true)}>
        Delete school
      </Button>

      <Dialog open={planOpen} onOpenChange={setPlanOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Assign subscription plan</DialogTitle>
            <DialogDescription>Record an invoice and extend {schoolName}&apos;s plan expiry.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Plan</Label>
              <Select
                value={planId}
                onChange={(e) => {
                  setPlanId(e.target.value);
                  const plan = plans.find((p) => p.value === e.target.value);
                  if (plan) setAmount(String(plan.price));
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
              <Label>Start date</Label>
              <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>End date</Label>
              <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPlanOpen(false)}>
              Cancel
            </Button>
            <Button onClick={assignPlan} loading={busy === 'plan'}>
              Save subscription
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={passwordOpen} onOpenChange={setPasswordOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Admin password reset</DialogTitle>
            <DialogDescription>Share this new password with the school administrator.</DialogDescription>
          </DialogHeader>
          <code className="rounded-md border bg-muted p-3 text-center font-mono text-lg">{password}</code>
          <DialogFooter>
            <Button
              onClick={() => {
                navigator.clipboard?.writeText(password);
                toast.success('Copied');
              }}
              variant="outline"
            >
              Copy
            </Button>
            <Button onClick={() => setPasswordOpen(false)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={`Delete ${schoolName}?`}
        description="All logins for this school will be disabled immediately. Data is soft-deleted."
        loading={busy === 'delete'}
        onConfirm={remove}
      />
    </div>
  );
}
