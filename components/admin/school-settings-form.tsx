'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { updateSchoolSettings } from '@/actions/settings';

export interface SchoolSettingsValues {
  _id: string;
  name: string;
  logo?: string | null;
  address?: string | null;
  city?: string | null;
  country?: string | null;
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  currency?: string | null;
  timezone?: string | null;
  receiptHeader?: string | null;
  receiptFooter?: string | null;
  lateFeePerDay?: number;
  feeDueDay?: number;
  attendanceThreshold?: number;
  sessionLabel?: string | null;
}

export function SchoolSettingsForm({ school }: { school: SchoolSettingsValues }) {
  const router = useRouter();
  const [values, setValues] = React.useState({
    name: school.name ?? '',
    logo: school.logo ?? '',
    address: school.address ?? '',
    city: school.city ?? '',
    country: school.country ?? '',
    phone: school.phone ?? '',
    email: school.email ?? '',
    website: school.website ?? '',
    currency: school.currency ?? 'PKR',
    timezone: school.timezone ?? '',
    receiptHeader: school.receiptHeader ?? '',
    receiptFooter: school.receiptFooter ?? '',
    lateFeePerDay: school.lateFeePerDay ?? 50,
    feeDueDay: school.feeDueDay ?? 10,
    attendanceThreshold: school.attendanceThreshold ?? 75,
    sessionLabel: school.sessionLabel ?? '',
  });
  const [loading, setLoading] = React.useState(false);

  const set = <K extends keyof typeof values>(key: K, value: (typeof values)[K]) =>
    setValues((prev) => ({ ...prev, [key]: value }));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    const fd = new FormData();
    fd.append('id', school._id);
    Object.entries(values).forEach(([key, value]) => fd.append(key, String(value)));
    const result = await updateSchoolSettings(fd);
    setLoading(false);
    if (result.ok) {
      toast.success(result.message);
      router.refresh();
    } else toast.error(result.message);
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>School identity</CardTitle>
          <CardDescription>Shown on receipts, reports and the parent portal.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>School name *</Label>
            <Input value={values.name} onChange={(e) => set('name', e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Logo URL</Label>
            <Input value={values.logo} onChange={(e) => set('logo', e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Email</Label>
            <Input type="email" value={values.email} onChange={(e) => set('email', e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Phone</Label>
            <Input value={values.phone} onChange={(e) => set('phone', e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Address</Label>
            <Input value={values.address} onChange={(e) => set('address', e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>City</Label>
            <Input value={values.city} onChange={(e) => set('city', e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Country</Label>
            <Input value={values.country} onChange={(e) => set('country', e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Website</Label>
            <Input value={values.website} onChange={(e) => set('website', e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Currency</Label>
            <Select value={values.currency} onChange={(e) => set('currency', e.target.value)}>
              {['PKR', 'INR', 'USD', 'AED', 'GBP', 'EUR', 'SAR'].map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Timezone</Label>
            <Input value={values.timezone} onChange={(e) => set('timezone', e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Current session label</Label>
            <Input value={values.sessionLabel} onChange={(e) => set('sessionLabel', e.target.value)} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Fee & attendance rules</CardTitle>
          <CardDescription>Defaults used when generating vouchers and attendance alerts.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label>Late fee per day</Label>
            <Input type="number" min={0} value={values.lateFeePerDay} onChange={(e) => set('lateFeePerDay', Number(e.target.value))} />
          </div>
          <div className="space-y-1.5">
            <Label>Fee due day</Label>
            <Input type="number" min={1} max={31} value={values.feeDueDay} onChange={(e) => set('feeDueDay', Number(e.target.value))} />
          </div>
          <div className="space-y-1.5">
            <Label>Attendance threshold %</Label>
            <Input type="number" min={1} max={100} value={values.attendanceThreshold} onChange={(e) => set('attendanceThreshold', Number(e.target.value))} />
          </div>
          <div className="space-y-1.5 sm:col-span-3">
            <Label>Receipt header</Label>
            <Input value={values.receiptHeader} onChange={(e) => set('receiptHeader', e.target.value)} />
          </div>
          <div className="space-y-1.5 sm:col-span-3">
            <Label>Receipt footer</Label>
            <Input value={values.receiptFooter} onChange={(e) => set('receiptFooter', e.target.value)} />
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" loading={loading} onClick={submit}>
          <Save className="h-4 w-4" /> Save settings
        </Button>
      </div>
    </form>
  );
}
