import type { LucideIcon } from 'lucide-react';
import { FolderOpen } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function EmptyState({
  icon: Icon = FolderOpen,
  title,
  description,
  actionLabel,
  onAction,
}: {
  icon?: LucideIcon;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#C7D2FE] bg-gradient-to-br from-[#F5F7FF] via-white to-[#F0F9FF] px-4 py-8 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#4F46E5] to-[#0EA5E9] text-white shadow-sm shadow-[#4F46E5]/20">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>
      <h3 className="mt-3 font-display text-sm font-bold text-[#1E1B4B]">{title}</h3>
      <p className="mt-1 max-w-sm text-xs text-slate-600">{description}</p>
      {actionLabel && onAction && (
        <Button onClick={onAction} variant="primary" size="sm" className="mt-3.5">
          {actionLabel}
        </Button>
      )}
    </div>
  );
}
