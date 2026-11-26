import type { LucideIcon } from 'lucide-react';
import { ArrowUpRight } from 'lucide-react';
import { cn } from '@/lib/utils';

export type StatCardTone =
  | 'default'
  | 'blue'
  | 'cyan'
  | 'green'
  | 'success'
  | 'purple'
  | 'orange'
  | 'warning'
  | 'pink'
  | 'red'
  | 'danger'
  | 'info';

const TONE_MAP: Record<
  StatCardTone,
  {
    topBar: string;
    value: string;
    iconBg: string;
    hoverBorder: string;
  }
> = {
  default: {
    topBar: 'bg-[#5B55F4]',
    value: 'text-[#25205B]',
    iconBg: 'bg-[#5B55F4]',
    hoverBorder: 'hover:border-[#5B55F4]/45',
  },
  blue: {
    topBar: 'bg-[#3B82F6]',
    value: 'text-[#2563EB]',
    iconBg: 'bg-[#3B82F6]',
    hoverBorder: 'hover:border-[#3B82F6]/50',
  },
  info: {
    topBar: 'bg-[#3B82F6]',
    value: 'text-[#2563EB]',
    iconBg: 'bg-[#3B82F6]',
    hoverBorder: 'hover:border-[#3B82F6]/50',
  },
  cyan: {
    topBar: 'bg-[#06B6D4]',
    value: 'text-[#0891B2]',
    iconBg: 'bg-[#06B6D4]',
    hoverBorder: 'hover:border-[#06B6D4]/50',
  },
  green: {
    topBar: 'bg-[#10B981]',
    value: 'text-[#059669]',
    iconBg: 'bg-[#10B981]',
    hoverBorder: 'hover:border-[#10B981]/50',
  },
  success: {
    topBar: 'bg-[#10B981]',
    value: 'text-[#059669]',
    iconBg: 'bg-[#10B981]',
    hoverBorder: 'hover:border-[#10B981]/50',
  },
  purple: {
    topBar: 'bg-[#8B5CF6]',
    value: 'text-[#7C3AED]',
    iconBg: 'bg-[#8B5CF6]',
    hoverBorder: 'hover:border-[#8B5CF6]/50',
  },
  orange: {
    topBar: 'bg-[#F59E0B]',
    value: 'text-[#D97706]',
    iconBg: 'bg-[#F59E0B]',
    hoverBorder: 'hover:border-[#F59E0B]/50',
  },
  warning: {
    topBar: 'bg-[#F59E0B]',
    value: 'text-[#D97706]',
    iconBg: 'bg-[#F59E0B]',
    hoverBorder: 'hover:border-[#F59E0B]/50',
  },
  pink: {
    topBar: 'bg-[#EC4899]',
    value: 'text-[#DB2777]',
    iconBg: 'bg-[#EC4899]',
    hoverBorder: 'hover:border-[#EC4899]/50',
  },
  red: {
    topBar: 'bg-[#EF4444]',
    value: 'text-[#DC2626]',
    iconBg: 'bg-[#EF4444]',
    hoverBorder: 'hover:border-[#EF4444]/50',
  },
  danger: {
    topBar: 'bg-[#EF4444]',
    value: 'text-[#DC2626]',
    iconBg: 'bg-[#EF4444]',
    hoverBorder: 'hover:border-[#EF4444]/50',
  },
};

export function StatCard({
  label,
  value,
  subtext,
  icon: Icon,
  trend,
  tone = 'default',
  onClick,
  className,
}: {
  label: string;
  value: string | number;
  subtext?: string;
  icon?: LucideIcon;
  trend?: string;
  tone?: StatCardTone;
  onClick?: () => void;
  className?: string;
}) {
  const palette = TONE_MAP[tone] ?? TONE_MAP.default;
  const Wrapper = onClick ? 'button' : 'div';

  return (
    <Wrapper
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={cn(
        'group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-[#E2E8F0]/90 bg-white text-left shadow-[0_2px_10px_rgba(23,35,59,0.03)] transition-all duration-150',
        'hover:-translate-y-0.5 hover:shadow-md',
        palette.hoverBorder,
        onClick &&
          'cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B55F4]',
        className
      )}
    >
      {/* Colored top accent stripe */}
      <div className={cn('h-1 w-full shrink-0', palette.topBar)} aria-hidden="true" />

      <div className="flex flex-1 flex-col justify-between p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#64748B] leading-snug">
              {label}
            </span>
            <div
              className={cn(
                'mt-2 font-display text-2xl sm:text-[26px] font-bold tracking-tight tabular-nums leading-none',
                palette.value
              )}
            >
              {value}
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {Icon && (
              <span
                className={cn(
                  'inline-flex h-10 w-10 items-center justify-center rounded-xl text-white shadow-xs transition-transform duration-150 group-hover:scale-105',
                  palette.iconBg
                )}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
            )}
          </div>
        </div>

        {(subtext || trend) && (
          <div className="mt-3 flex items-center justify-between gap-2 text-xs text-[#64748B]">
            <div className="flex items-center gap-1.5 min-w-0">
              {trend && <span className="font-semibold text-[#17233B] tabular-nums">{trend}</span>}
              {trend && subtext && <span aria-hidden="true">·</span>}
              {subtext && <span className="truncate">{subtext}</span>}
            </div>
            {onClick && (
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0 opacity-0 transition-opacity group-hover:opacity-100 text-[#5B55F4]" />
            )}
          </div>
        )}
      </div>
    </Wrapper>
  );
}
