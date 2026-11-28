'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { signOut } from 'next-auth/react';
import { useTheme } from 'next-themes';
import {
  Banknote,
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  Bus,
  CalendarCheck,
  CalendarDays,
  CalendarOff,
  ChevronDown,
  ClipboardList,
  CreditCard,
  FileText,
  FolderOpen,
  GraduationCap,
  KeyRound,
  Layers,
  LayoutDashboard,
  Library,
  LogOut,
  Megaphone,
  Menu,
  Moon,
  ScrollText,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  TrendingUp,
  User,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { cn, formatDate, initials } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ROLE_LABELS } from '@/lib/nav';
import type { SessionUser } from '@/types';

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  LayoutDashboard,
  Users,
  GraduationCap,
  BookOpen,
  CalendarCheck,
  Wallet,
  ClipboardList,
  FileText,
  Banknote,
  TrendingUp,
  Library,
  Bus,
  Megaphone,
  BarChart3,
  ShieldCheck,
  Settings,
  CalendarDays,
  FolderOpen,
  CalendarOff,
  User,
  KeyRound,
  Building2,
  Layers,
  CreditCard,
  ScrollText,
};

export interface NavItem {
  label: string;
  href: string;
  icon: string;
}

interface PortalShellProps {
  user: SessionUser;
  nav: readonly NavItem[];
  children: React.ReactNode;
  portalLabel: string;
  notices?: { _id: string; title: string; body: string; publishedAt: string }[];
  noticesHref: string;
  accent?: string;
}

export function PortalShell({
  user,
  nav,
  children,
  portalLabel,
  notices = [],
  noticesHref,
  accent = 'from-blue-600 to-indigo-600',
}: PortalShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [search, setSearch] = React.useState('');

  React.useEffect(() => setMounted(true), []);
  React.useEffect(() => setMobileOpen(false), [pathname]);

  const current = [...nav].sort((a, b) => b.href.length - a.href.length).find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`));

  const onSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!search.trim()) return;
    const match = nav.find((item) => item.label.toLowerCase().includes(search.toLowerCase()));
    if (match) {
      router.push(match.href);
      setSearch('');
    }
  };

  const sidebar = (
    <div className="flex h-full flex-col bg-slate-950 text-slate-100">
      <div className="flex h-16 items-center gap-2.5 border-b border-white/10 px-5">
        <div className={cn('rounded-lg bg-gradient-to-br p-1.5 text-white', accent)}>
          <GraduationCap className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-bold tracking-tight">SchoolPro</p>
          <p className="truncate text-[11px] text-slate-400">{user.schoolName || portalLabel}</p>
        </div>
        <button className="ml-auto text-slate-400 lg:hidden" onClick={() => setMobileOpen(false)} aria-label="Close menu">
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="px-3 py-3">
        <p className="px-2 pb-2 text-[10px] font-semibold uppercase tracking-widest text-slate-500">{portalLabel}</p>
        <nav className="space-y-0.5">
          {nav.map((item) => {
            const Icon = ICONS[item.icon] ?? LayoutDashboard;
            const active = item.href === '/admin' || item.href === '/superadmin' || item.href === '/teacher' || item.href === '/student'
              ? pathname === item.href
              : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex items-center gap-3 rounded-md px-2.5 py-2 text-sm transition-colors',
                  active ? 'bg-white/10 font-medium text-white' : 'text-slate-400 hover:bg-white/5 hover:text-white'
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="mt-auto border-t border-white/10 p-3">
        <div className="flex items-center gap-2.5 rounded-lg bg-white/5 p-2.5">
          <Avatar className="h-8 w-8">
            {user.avatar ? <AvatarImage src={user.avatar} alt={user.name} /> : null}
            <AvatarFallback className="bg-white/10 text-white">{initials(user.name)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-white">{user.name}</p>
            <p className="truncate text-[10px] text-slate-400">{ROLE_LABELS[user.role] ?? user.role}</p>
          </div>
          <button
            onClick={() => signOut({ callbackUrl: '/login' })}
            className="text-slate-400 hover:text-white"
            aria-label="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">{sidebar}</aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85%] shadow-xl">{sidebar}</aside>
        </div>
      ) : null}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b bg-background/85 px-4 backdrop-blur-md sm:px-6">
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open menu">
            <Menu className="h-5 w-5" />
          </Button>

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold sm:text-base">{current?.label ?? portalLabel}</p>
            <p className="hidden truncate text-xs text-muted-foreground sm:block">
              {user.schoolName ? `${user.schoolName} · ` : ''}
              {new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
            </p>
          </div>

          <form onSubmit={onSearch} className="relative hidden w-56 xl:block">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Jump to module…"
              className="h-9 w-full rounded-md border bg-background pl-8 pr-3 text-sm outline-none focus:ring-1 focus:ring-ring"
            />
          </form>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="relative" aria-label="Notifications">
                <Bell className="h-5 w-5" />
                {notices.length ? (
                  <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[9px] font-bold text-destructive-foreground">
                    {notices.length > 9 ? '9+' : notices.length}
                  </span>
                ) : null}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-80">
              <DropdownMenuLabel>Latest notices</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {notices.length ? (
                notices.slice(0, 5).map((notice) => (
                  <DropdownMenuItem key={notice._id} asChild className="flex-col items-start gap-0.5 py-2">
                    <Link href={noticesHref}>
                      <span className="line-clamp-1 font-medium">{notice.title}</span>
                      <span className="line-clamp-2 text-xs text-muted-foreground">{notice.body}</span>
                      <span className="text-[10px] text-muted-foreground">{formatDate(notice.publishedAt)}</span>
                    </Link>
                  </DropdownMenuItem>
                ))
              ) : (
                <p className="px-2 py-6 text-center text-sm text-muted-foreground">No notices yet</p>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link href={noticesHref} className="justify-center text-sm font-medium text-primary">
                  View all notices
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <Button
            variant="ghost"
            size="icon"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            aria-label="Toggle theme"
          >
            {mounted && theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="flex items-center gap-2 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <Avatar className="h-8 w-8">
                  {user.avatar ? <AvatarImage src={user.avatar} alt={user.name} /> : null}
                  <AvatarFallback>{initials(user.name)}</AvatarFallback>
                </Avatar>
                <ChevronDown className="hidden h-4 w-4 text-muted-foreground sm:block" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel className="normal-case">
                <span className="block text-sm font-medium text-foreground">{user.name}</span>
                <span className="block truncate text-xs font-normal text-muted-foreground">{user.email}</span>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link href={nav[nav.length - 1]?.href ?? '/login'}>
                  <User className="h-4 w-4" /> My profile
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
                {mounted && theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                Toggle theme
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => signOut({ callbackUrl: '/login' })} className="text-destructive">
                <LogOut className="h-4 w-4" /> Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>

        {user.impersonatedBy ? (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-300 bg-amber-50 px-4 py-2 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-200 sm:px-6">
            <span>
              You are signed in as <strong>{user.email}</strong> via super-admin impersonation. Actions are audited.
            </span>
            <Button size="sm" variant="outline" onClick={() => signOut({ callbackUrl: '/login' })}>
              End impersonation
            </Button>
          </div>
        ) : null}

        <main className="mx-auto w-full max-w-7xl p-4 sm:p-6">{children}</main>
        <footer className="mx-auto w-full max-w-7xl px-4 pb-6 pt-2 text-center text-xs text-muted-foreground sm:px-6">
          SchoolPro · Multi-tenant school management · {new Date().getFullYear()}
        </footer>
      </div>
    </div>
  );
}
