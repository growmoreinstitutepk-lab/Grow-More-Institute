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
    surface: string;
    border: string;
    label: string;
    value: string;
    iconBg: string;
    progressBar: string;
    hoverBorder: string;
  }
> = {
  default: {
    surface: 'bg-gradient-to-br from-[#EEF2FF] via-[#F5F7FF] to-white',
    border: 'border-[#C7D2FE]/70',
    label: 'text-[#4338CA]/80',
    value: 'text-[#1E1B4B]',
    iconBg: 'bg-gradient-to-br from-[#4F46E5] to-[#6366F1] shadow-[#4F46E5]/25',
    progressBar: 'bg-gradient-to-r from-[#4F46E5] to-[#6366F1]',
    hoverBorder: 'hover:border-[#4F46E5]/60',
  },
  blue: {
    surface: 'bg-gradient-to-br from-[#E0F2FE] via-[#F0F9FF] to-white',
    border: 'border-[#BAE6FD]/80',
    label: 'text-[#0369A1]/85',
    value: 'text-[#0C4A6E]',
    iconBg: 'bg-gradient-to-br from-[#0284C7] to-[#38BDF8] shadow-[#0EA5E9]/25',
    progressBar: 'bg-gradient-to-r from-[#0284C7] to-[#38BDF8]',
    hoverBorder: 'hover:border-[#0EA5E9]/60',
  },
  info: {
    surface: 'bg-gradient-to-br from-[#E0F2FE] via-[#F0F9FF] to-white',
    border: 'border-[#BAE6FD]/80',
    label: 'text-[#0369A1]/85',
    value: 'text-[#0C4A6E]',
    iconBg: 'bg-gradient-to-br from-[#0284C7] to-[#38BDF8] shadow-[#0EA5E9]/25',
    progressBar: 'bg-gradient-to-r from-[#0284C7] to-[#38BDF8]',
    hoverBorder: 'hover:border-[#0EA5E9]/60',
  },
  cyan: {
    surface: 'bg-gradient-to-br from-[#CFFAFE] via-[#ECFEFF] to-white',
    border: 'border-[#A5F3FC]/80',
    label: 'text-[#0E7490]/85',
    value: 'text-[#164E63]',
    iconBg: 'bg-gradient-to-br from-[#0891B2] to-[#06B6D4] shadow-[#06B6D4]/25',
    progressBar: 'bg-gradient-to-r from-[#0891B2] to-[#06B6D4]',
    hoverBorder: 'hover:border-[#06B6D4]/60',
  },
  green: {
    surface: 'bg-gradient-to-br from-[#D1FAE5] via-[#ECFDF5] to-white',
    border: 'border-[#A7F3D0]/80',
    label: 'text-[#047857]/85',
    value: 'text-[#064E3B]',
    iconBg: 'bg-gradient-to-br from-[#059669] to-[#10B981] shadow-[#10B981]/25',
    progressBar: 'bg-gradient-to-r from-[#059669] to-[#10B981]',
    hoverBorder: 'hover:border-[#10B981]/60',
  },
  success: {
    surface: 'bg-gradient-to-br from-[#D1FAE5] via-[#ECFDF5] to-white',
    border: 'border-[#A7F3D0]/80',
    label: 'text-[#047857]/85',
    value: 'text-[#064E3B]',
    iconBg: 'bg-gradient-to-br from-[#059669] to-[#10B981] shadow-[#10B981]/25',
    progressBar: 'bg-gradient-to-r from-[#059669] to-[#10B981]',
    hoverBorder: 'hover:border-[#10B981]/60',
  },
  purple: {
    surface: 'bg-gradient-to-br from-[#EDE9FE] via-[#F5F3FF] to-white',
    border: 'border-[#DDD6FE]/80',
    label: 'text-[#6D28D9]/85',
    value: 'text-[#4C1D95]',
    iconBg: 'bg-gradient-to-br from-[#7C3AED] to-[#A855F7] shadow-[#7C3AED]/25',
    progressBar: 'bg-gradient-to-r from-[#7C3AED] to-[#A855F7]',
    hoverBorder: 'hover:border-[#8B5CF6]/60',
  },
  orange: {
    surface: 'bg-gradient-to-br from-[#FFEDD5] via-[#FFF7ED] to-white',
    border: 'border-[#FED7AA]/85',
    label: 'text-[#C2410C]/85',
    value: 'text-[#7C2D12]',
    iconBg: 'bg-gradient-to-br from-[#EA580C] to-[#F97316] shadow-[#F97316]/25',
    progressBar: 'bg-gradient-to-r from-[#EA580C] to-[#F97316]',
    hoverBorder: 'hover:border-[#F97316]/60',
  },
  warning: {
    surface: 'bg-gradient-to-br from-[#FEF3C7] via-[#FFFBEB] to-white',
    border: 'border-[#FDE68A]/85',
    label: 'text-[#B45309]/85',
    value: 'text-[#78350F]',
    iconBg: 'bg-gradient-to-br from-[#D97706] to-[#F59E0B] shadow-[#F59E0B]/25',
    progressBar: 'bg-gradient-to-r from-[#D97706] to-[#F59E0B]',
    hoverBorder: 'hover:border-[#F59E0B]/60',
  },
  pink: {
    surface: 'bg-gradient-to-br from-[#FCE7F3] via-[#FDF2F8] to-white',
    border: 'border-[#FBCFE8]/85',
    label: 'text-[#BE185D]/85',
    value: 'text-[#831843]',
    iconBg: 'bg-gradient-to-br from-[#DB2777] to-[#EC4899] shadow-[#EC4899]/25',
    progressBar: 'bg-gradient-to-r from-[#DB2777] to-[#EC4899]',
    hoverBorder: 'hover:border-[#EC4899]/60',
  },
  red: {
    surface: 'bg-gradient-to-br from-[#FFE4E6] via-[#FFF1F2] to-white',
    border: 'border-[#FECDD3]/85',
    label: 'text-[#BE123C]/85',
    value: 'text-[#881337]',
    iconBg: 'bg-gradient-to-br from-[#E11D48] to-[#FB7185] shadow-[#F43F5E]/25',
    progressBar: 'bg-gradient-to-r from-[#E11D48] to-[#FB7185]',
    hoverBorder: 'hover:border-[#F43F5E]/60',
  },
  danger: {
    surface: 'bg-gradient-to-br from-[#FFE4E6] via-[#FFF1F2] to-white',
    border: 'border-[#FECDD3]/85',
    label: 'text-[#BE123C]/85',
    value: 'text-[#881337]',
    iconBg: 'bg-gradient-to-br from-[#E11D48] to-[#FB7185] shadow-[#F43F5E]/25',
    progressBar: 'bg-gradient-to-r from-[#E11D48] to-[#FB7185]',
    hoverBorder: 'hover:border-[#F43F5E]/60',
  },
};

export function StatCard({
  label,
  value,
  subtext,
  icon: Icon,
  trend,
  tone = 'default',
  progress,
  onClick,
  className,
}: {
  label: string;
  value: string | number;
  subtext?: string;
  icon?: LucideIcon;
  trend?: string;
  tone?: StatCardTone;
  progress?: number;
  onClick?: () => void;
  className?: string;
}) {
  const palette = TONE_MAP[tone] ?? TONE_MAP.default;
  const Wrapper = onClick ? 'button' : 'div';
  const clampedProgress =
    typeof progress === 'number' ? Math.max(0, Math.min(100, Math.round(progress))) : null;

  return (
    <Wrapper
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={cn(
        'group relative flex flex-col justify-between overflow-hidden rounded-xl border text-left shadow-[0_2px_10px_rgba(30,27,75,0.04)] transition-all duration-150',
        palette.surface,
        palette.border,
        onClick &&
          'hover:-translate-y-0.5 hover:shadow-md cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]',
        onClick && palette.hoverBorder,
        className
      )}
    >
      <div className="flex flex-1 flex-col justify-between p-2.5 sm:p-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <span
              className={cn(
                'block text-[10px] sm:text-[11px] font-bold uppercase tracking-wider leading-tight truncate',
                palette.label
              )}
            >
              {label}
            </span>
            <div
              className={cn(
                'mt-1 font-display text-base sm:text-xl font-bold tracking-tight tabular-nums leading-none',
                palette.value
              )}
            >
              {value}
            </div>
          </div>

          {Icon && (
            <span
              className={cn(
                'inline-flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-sm transition-transform duration-150 group-hover:scale-105',
                palette.iconBg
              )}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
            </span>
          )}
        </div>

        {clampedProgress !== null && (
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/80 ring-1 ring-slate-200/60">
            <div
              className={cn('h-full rounded-full transition-all duration-300', palette.progressBar)}
              style={{ width: `${clampedProgress}%` }}
            />
          </div>
        )}

        {(subtext || trend) && (
          <div className="mt-1.5 sm:mt-2 flex items-center justify-between gap-1.5 text-[10px] sm:text-[11px] text-slate-600">
            <div className="flex items-center gap-1 min-w-0">
              {trend && <span className="font-semibold text-slate-900 tabular-nums">{trend}</span>}
              {trend && subtext && <span aria-hidden="true">·</span>}
              {subtext && <span className="truncate">{subtext}</span>}
            </div>
            {onClick && (
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0 opacity-50 transition-all duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100 text-[#4F46E5]" />
            )}
          </div>
        )}
      </div>
    </Wrapper>
  );
}
