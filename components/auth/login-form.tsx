'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { signIn, getSession } from 'next-auth/react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { Eye, EyeOff, GraduationCap, Loader2, Lock, Mail, ShieldCheck, Sparkles, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PORTAL_HOME, ROLE_PORTAL } from '@/types';
import type { Role } from '@/types';

const schema = z.object({
  email: z.string().trim().email('Enter a valid email'),
  password: z.string().min(1, 'Password is required'),
});

type FormValues = z.infer<typeof schema>;

const DEMO_ACCOUNTS = [
  { label: 'Super Admin', email: 'superadmin@schoolpro.dev', password: 'SuperAdmin@123', tone: 'text-primary-foreground' },
  { label: 'School Admin', email: 'admin@demoschool.dev', password: 'Admin@123', tone: 'text-primary-foreground' },
  { label: 'Teacher', email: 'teacher@demoschool.dev', password: 'Teacher@123', tone: 'text-primary-foreground' },
  { label: 'Student', email: 'student@demoschool.dev', password: 'Student@123', tone: 'text-primary-foreground' },
];

export function LoginForm({ callbackUrl }: { callbackUrl?: string }) {
  const router = useRouter();
  const [showPassword, setShowPassword] = React.useState(false);
  const [serverError, setServerError] = React.useState('');

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setServerError('');
    const result = await signIn('credentials', {
      email: values.email,
      password: values.password,
      redirect: false,
    });

    if (!result || result.error) {
      setServerError('Invalid email or password, or your school account is suspended.');
      toast.error('Sign in failed');
      return;
    }

    const session = await getSession();
    const role = session?.user?.role as Role | undefined;
    if (!role) {
      setServerError('Your session could not be established. Please try again.');
      return;
    }

    toast.success(`Welcome back, ${session?.user?.name ?? 'user'}`);
    const portal = PORTAL_HOME[ROLE_PORTAL[role]];
    const target =
      callbackUrl && (callbackUrl === portal || callbackUrl.startsWith(`${portal}/`)) ? callbackUrl : portal;
    router.push(target);
    router.refresh();
  });

  return (
    <div className="flex min-h-screen">
      {/* Branding panel */}
      <div className="relative hidden w-1/2 flex-col justify-between overflow-hidden bg-primary p-10 text-primary-foreground lg:flex xl:p-14">
        <div className="relative flex items-center gap-3">
          <div className="rounded-[8px] bg-primary-foreground/10 p-2.5">
            <GraduationCap className="h-6 w-6" />
          </div>
          <div>
            <p className="text-lg font-bold tracking-tight">SchoolPro</p>
            <p className="text-xs text-slate-400">Multi-tenant school management</p>
          </div>
        </div>

        <div className="relative max-w-lg">
          <h1 className="text-4xl font-bold leading-tight xl:text-5xl">
            Run your entire institute from one calm dashboard.
          </h1>
          <p className="mt-4 text-base text-slate-300">
            Admissions, attendance, fee vouchers, exams, report cards, payroll, library and transport — built for
            schools, coaching centres and academies.
          </p>
          <div className="mt-8 grid gap-3 sm:grid-cols-2">
            {[
              { icon: Users, text: 'Students & staff records' },
              { icon: ShieldCheck, text: 'Role-based access control' },
              { icon: Sparkles, text: 'Fee, exam & payroll automation' },
              { icon: GraduationCap, text: 'Four dedicated portals' },
            ].map((item) => (
              <div key={item.text} className="flex items-center gap-2 rounded-lg bg-white/5 px-3 py-2 text-sm text-slate-200">
                <item.icon className="h-4 w-4 text-blue-400" />
                {item.text}
              </div>
            ))}
          </div>
        </div>

        <div className="relative flex items-center justify-between text-xs text-slate-500">
          <span>© {new Date().getFullYear()} SchoolPro</span>
          <span>Secure JWT sessions · bcrypt</span>
        </div>
      </div>

      {/* Form panel */}
      <div className="flex w-full flex-col justify-center px-5 py-10 sm:px-10 lg:w-1/2">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-8 flex items-center gap-2 lg:hidden">
            <div className="rounded-[8px] bg-primary p-2 text-primary-foreground">
              <GraduationCap className="h-5 w-5" />
            </div>
            <span className="text-lg font-bold">SchoolPro</span>
          </div>

          <h2 className="text-2xl font-bold tracking-tight">Sign in to your portal</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Use the credentials provided by your school administrator.
          </p>

          <form onSubmit={onSubmit} className="mt-7 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email">Email address</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@school.com"
                  className="pl-9"
                  {...register('email')}
                />
              </div>
              {errors.email ? <p className="text-xs text-destructive">{errors.email.message}</p> : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  className="pl-9 pr-10"
                  {...register('password')}
                />
                <button
                  type="button"
                  className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.password ? <p className="text-xs text-destructive">{errors.password.message}</p> : null}
            </div>

            {serverError ? (
              <div className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
                {serverError}
              </div>
            ) : null}

            <Button type="submit" className="w-full" size="lg" loading={isSubmitting}>
              {isSubmitting ? 'Signing in…' : 'Sign in'}
            </Button>
          </form>

          <div className="mt-8">
            <div className="flex items-center gap-3">
              <div className="h-px flex-1 bg-border" />
              <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                Demo accounts
              </span>
              <div className="h-px flex-1 bg-border" />
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((account) => (
                <button
                  key={account.email}
                  type="button"
                  onClick={() => {
                    setValue('email', account.email);
                    setValue('password', account.password);
                    toast.info(`Filled ${account.label} credentials`);
                  }}
                  className="rounded-lg border px-3 py-2 text-left transition-colors hover:bg-accent"
                >
                  <p className={`text-xs font-semibold ${account.tone}`}>{account.label}</p>
                  <p className="truncate text-[10px] text-muted-foreground">{account.email}</p>
                </button>
              ))}
            </div>
            <p className="mt-3 text-center text-[11px] text-muted-foreground">
              Run <code className="rounded bg-muted px-1 py-0.5">npm run seed</code> to create these accounts.
            </p>
          </div>

          <p className="mt-8 text-center text-xs text-muted-foreground">
            Having trouble? Contact your school administrator or{' '}
            <Link href="mailto:support@schoolpro.dev" className="text-primary hover:underline">
              platform support
            </Link>
            .
          </p>
        </div>
      </div>
    </div>
  );
}
