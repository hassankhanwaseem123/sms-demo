'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/primitives';
import { updatePlatformSettings } from '@/actions/superadmin';

export interface PlatformSettingsValues {
  platformName: string;
  supportEmail: string;
  supportPhone: string;
  defaultCurrency: string;
  trialDays: number;
  allowSelfSignup: boolean;
  maintenanceMode: boolean;
  smsEnabled: boolean;
  whatsappEnabled: boolean;
}

export function PlatformSettingsForm({ initial }: { initial: PlatformSettingsValues }) {
  const router = useRouter();
  const [values, setValues] = React.useState(initial);
  const [loading, setLoading] = React.useState(false);

  const set = <K extends keyof PlatformSettingsValues>(key: K, value: PlatformSettingsValues[K]) =>
    setValues((prev) => ({ ...prev, [key]: value }));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    const fd = new FormData();
    Object.entries(values).forEach(([key, value]) => fd.append(key, String(value)));
    const result = await updatePlatformSettings(fd);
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
          <CardTitle>Platform identity</CardTitle>
          <CardDescription>Shown in emails, PDFs and support communication.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Platform name *</Label>
            <Input value={values.platformName} onChange={(e) => set('platformName', e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Support email *</Label>
            <Input type="email" value={values.supportEmail} onChange={(e) => set('supportEmail', e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Support phone</Label>
            <Input value={values.supportPhone} onChange={(e) => set('supportPhone', e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Default currency</Label>
            <Select value={values.defaultCurrency} onChange={(e) => set('defaultCurrency', e.target.value)}>
              {['PKR', 'INR', 'USD', 'AED', 'GBP', 'EUR', 'SAR'].map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Trial length (days)</Label>
            <Input
              type="number"
              min={0}
              value={values.trialDays}
              onChange={(e) => set('trialDays', Number(e.target.value))}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Platform controls</CardTitle>
          <CardDescription>Feature switches applied across all tenants.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-1">
          {[
            {
              key: 'allowSelfSignup' as const,
              label: 'Allow school self signup',
              description: 'Let new schools register without super admin approval.',
            },
            {
              key: 'maintenanceMode' as const,
              label: 'Maintenance mode',
              description: 'Block school portals and show a maintenance notice.',
            },
            {
              key: 'smsEnabled' as const,
              label: 'SMS notifications',
              description: 'Enable SMS delivery for fee reminders and alerts.',
            },
            {
              key: 'whatsappEnabled' as const,
              label: 'WhatsApp notifications',
              description: 'Enable WhatsApp delivery for parent communication.',
            },
          ].map((item) => (
            <div key={item.key} className="flex items-center justify-between gap-4 border-b py-3 last:border-0">
              <div>
                <p className="text-sm font-medium">{item.label}</p>
                <p className="text-xs text-muted-foreground">{item.description}</p>
              </div>
              <Switch checked={values[item.key]} onCheckedChange={(checked) => set(item.key, checked)} />
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" loading={loading}>
          <Save className="h-4 w-4" /> Save settings
        </Button>
      </div>
    </form>
  );
}
