import { AlertCircle, CheckCircle2, Clock, MinusCircle, ShieldAlert } from 'lucide-react';
import { cn } from '@/lib/utils';

export type BadgeTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

const TONE_MAP: Record<
  BadgeTone,
  { text: string; bg: string; border: string; Icon: typeof CheckCircle2 }
> = {
  success: {
    text: 'text-[#15803D]',
    bg: 'bg-[#16A34A]/10',
    border: 'border-[#16A34A]/25',
    Icon: CheckCircle2,
  },
  warning: {
    text: 'text-[#B45309]',
    bg: 'bg-[#F59E0B]/12',
    border: 'border-[#F59E0B]/30',
    Icon: Clock,
  },
  danger: {
    text: 'text-[#B91C1C]',
    bg: 'bg-[#DC2626]/10',
    border: 'border-[#DC2626]/25',
    Icon: AlertCircle,
  },
  info: {
    text: 'text-[#1D4ED8]',
    bg: 'bg-[#2563EB]/10',
    border: 'border-[#2563EB]/25',
    Icon: ShieldAlert,
  },
  neutral: {
    text: 'text-[#475569]',
    bg: 'bg-[#F1F5F9]',
    border: 'border-[#CBD5E1]',
    Icon: MinusCircle,
  },
};

export function inferStatusTone(status: string): BadgeTone {
  const s = status.toLowerCase().trim();
  if (
    [
      'active',
      'paid',
      'approved',
      'present',
      'enrolled',
      'resolved',
      'recognized',
      'published',
      'pass',
      'honors',
      'good_standing',
      'reviewed',
      'low',
    ].includes(s)
  ) {
    return 'success';
  }
  if (
    [
      'pending',
      'partial',
      'partial paid',
      'trial',
      'late',
      'in_progress',
      'in progress',
      'follow_up',
      'on_leave',
      'probation',
      'submitted',
      'medium',
    ].includes(s)
  ) {
    return 'warning';
  }
  if (
    [
      'suspended',
      'overdue',
      'unpaid',
      'rejected',
      'absent',
      'fail',
      'open',
      'cancelled',
      'archived',
      'high',
      'inactive',
    ].includes(s)
  ) {
    return 'danger';
  }
  if (['inquiry', 'early_departure', 'leave', 'advance payment', 'advance'].includes(s)) {
    return 'info';
  }
  return 'neutral';
}

export function StatusBadge({
  label,
  tone,
  className,
}: {
  label: string;
  tone?: BadgeTone;
  className?: string;
}) {
  const resolved = tone ?? inferStatusTone(label);
  const { text, bg, border, Icon } = TONE_MAP[resolved];
  const display = label.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap shrink-0 leading-tight',
        text,
        bg,
        border,
        className
      )}
    >
      <Icon className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
      <span>{display}</span>
    </span>
  );
}
