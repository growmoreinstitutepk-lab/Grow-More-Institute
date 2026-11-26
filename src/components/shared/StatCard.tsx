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
    topBar: 'bg-gradient-to-r from-[#4F46E5] to-[#6366F1]',
    value: 'text-[#1E1B4B]',
    iconBg: 'bg-[#4F46E5]',
    hoverBorder: 'hover:border-[#4F46E5]/45',
  },
  blue: {
    topBar: 'bg-[#3B82F6]',
    value: 'text-[#1D4ED8]',
    iconBg: 'bg-[#3B82F6]',
    hoverBorder: 'hover:border-[#3B82F6]/50',
  },
  info: {
    topBar: 'bg-[#3B82F6]',
    value: 'text-[#1D4ED8]',
    iconBg: 'bg-[#3B82F6]',
    hoverBorder: 'hover:border-[#3B82F6]/50',
  },
  cyan: {
    topBar: 'bg-[#06B6D4]',
    value: 'text-[#0E7490]',
    iconBg: 'bg-[#06B6D4]',
    hoverBorder: 'hover:border-[#06B6D4]/50',
  },
  green: {
    topBar: 'bg-[#10B981]',
    value: 'text-[#047857]',
    iconBg: 'bg-[#10B981]',
    hoverBorder: 'hover:border-[#10B981]/50',
  },
  success: {
    topBar: 'bg-[#10B981]',
    value: 'text-[#047857]',
    iconBg: 'bg-[#10B981]',
    hoverBorder: 'hover:border-[#10B981]/50',
  },
  purple: {
    topBar: 'bg-[#8B5CF6]',
    value: 'text-[#6D28D9]',
    iconBg: 'bg-[#8B5CF6]',
    hoverBorder: 'hover:border-[#8B5CF6]/50',
  },
  orange: {
    topBar: 'bg-[#F59E0B]',
    value: 'text-[#B45309]',
    iconBg: 'bg-[#F59E0B]',
    hoverBorder: 'hover:border-[#F59E0B]/50',
  },
  warning: {
    topBar: 'bg-[#F59E0B]',
    value: 'text-[#B45309]',
    iconBg: 'bg-[#F59E0B]',
    hoverBorder: 'hover:border-[#F59E0B]/50',
  },
  pink: {
    topBar: 'bg-[#EC4899]',
    value: 'text-[#BE185D]',
    iconBg: 'bg-[#EC4899]',
    hoverBorder: 'hover:border-[#EC4899]/50',
  },
  red: {
    topBar: 'bg-[#EF4444]',
    value: 'text-[#B91C1C]',
    iconBg: 'bg-[#EF4444]',
    hoverBorder: 'hover:border-[#EF4444]/50',
  },
  danger: {
    topBar: 'bg-[#EF4444]',
    value: 'text-[#B91C1C]',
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
        'group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white text-left shadow-[0_2px_12px_rgba(15,23,42,0.03)] transition-all duration-200',
        'hover:-translate-y-0.5 hover:shadow-[0_10px_24px_rgba(30,27,75,0.07)]',
        palette.hoverBorder,
        onClick &&
          'cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]',
        className
      )}
    >
      {/* Colored top accent stripe */}
      <div className={cn('h-1 w-full shrink-0', palette.topBar)} aria-hidden="true" />

      <div className="flex flex-1 flex-col justify-between p-3 sm:p-4">
        <div className="flex items-start justify-between gap-2 sm:gap-3">
          <div className="min-w-0">
            <span className="block text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-[#64748B] leading-snug">
              {label}
            </span>
            <div
              className={cn(
                'mt-1.5 font-display text-lg sm:text-[24px] font-bold tracking-tight tabular-nums leading-none',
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
                  'inline-flex h-8 w-8 sm:h-10 sm:w-10 items-center justify-center rounded-lg sm:rounded-xl text-white shadow-xs transition-transform duration-200 group-hover:scale-105',
                  palette.iconBg
                )}
              >
                <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
              </span>
            )}
          </div>
        </div>

        {(subtext || trend) && (
          <div className="mt-2 sm:mt-3 flex items-center justify-between gap-2 text-[11px] sm:text-xs text-[#64748B]">
            <div className="flex items-center gap-1.5 min-w-0">
              {trend && <span className="font-semibold text-[#0F172A] tabular-nums">{trend}</span>}
              {trend && subtext && <span aria-hidden="true">·</span>}
              {subtext && <span className="truncate">{subtext}</span>}
            </div>
            {onClick && (
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0 opacity-0 transition-opacity duration-150 group-hover:opacity-100 text-[#4F46E5]" />
            )}
          </div>
        )}
      </div>
    </Wrapper>
  );
}
