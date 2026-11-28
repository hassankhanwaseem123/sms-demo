import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none',
  {
    variants: {
      variant: {
        default: 'border-transparent bg-primary text-primary-foreground',
        secondary: 'border-transparent bg-secondary text-secondary-foreground',
        destructive: 'border-transparent bg-destructive text-destructive-foreground',
        outline: 'text-foreground',
        success: 'border-transparent bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
        warning: 'border-transparent bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
        info: 'border-transparent bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300',
        muted: 'border-transparent bg-muted text-muted-foreground',
      },
    },
    defaultVariants: { variant: 'default' },
  }
);

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

const STATUS_VARIANTS: Record<string, BadgeProps['variant']> = {
  active: 'success',
  paid: 'success',
  present: 'success',
  approved: 'success',
  resolved: 'success',
  completed: 'success',
  published: 'success',
  graded: 'success',
  returned: 'success',
  pending: 'warning',
  partial: 'warning',
  unpaid: 'warning',
  late: 'warning',
  open: 'warning',
  scheduled: 'info',
  issued: 'info',
  ongoing: 'info',
  in_review: 'info',
  trial: 'info',
  absent: 'destructive',
  rejected: 'destructive',
  suspended: 'destructive',
  overdue: 'destructive',
  expired: 'destructive',
  cancelled: 'muted',
  inactive: 'muted',
  left: 'muted',
  closed: 'muted',
  waived: 'muted',
  transferred: 'muted',
  graduated: 'info',
  resigned: 'muted',
  maintenance: 'warning',
  retired: 'muted',
  lost: 'destructive',
};

export function StatusBadge({ status, className }: { status?: string | null; className?: string }) {
  const key = (status || '').toLowerCase();
  const label = key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  return (
    <Badge variant={STATUS_VARIANTS[key] ?? 'secondary'} className={className}>
      {label || '—'}
    </Badge>
  );
}

export { Badge, badgeVariants };
