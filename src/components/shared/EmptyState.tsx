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
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-4 py-8 text-center">
      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-[#1E1B4B]">
        <Icon className="h-4.5 w-4.5" aria-hidden="true" />
      </div>
      <h3 className="mt-2.5 font-display text-sm font-semibold text-[#1E1B4B]">{title}</h3>
      <p className="mt-1 max-w-sm text-xs text-slate-500">{description}</p>
      {actionLabel && onAction && (
        <Button onClick={onAction} variant="primary" size="sm" className="mt-3">
          {actionLabel}
        </Button>
      )}
    </div>
  );
}
