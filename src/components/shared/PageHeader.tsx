import * as React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

export function PageHeader({
  title,
  description,
  breadcrumbs,
  actions,
}: {
  title: string;
  description?: string;
  breadcrumbs?: BreadcrumbItem[];
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-3 flex flex-col gap-2 border-b border-[#E0E7FF] pb-2.5 sm:mb-4 sm:gap-3 sm:pb-3 sm:flex-row sm:items-end sm:justify-between no-print">
      <div className="min-w-0">
        {breadcrumbs && breadcrumbs.length > 0 && (
          <nav aria-label="Breadcrumb" className="mb-0.5 flex flex-wrap items-center gap-1 text-[11px] text-slate-500">
            {breadcrumbs.map((crumb, idx) => (
              <React.Fragment key={crumb.label}>
                {idx > 0 && <ChevronRight className="h-3 w-3 text-[#818CF8]" aria-hidden="true" />}
                {crumb.to ? (
                  <Link to={crumb.to} className="hover:text-[#4F46E5] transition-colors whitespace-nowrap">
                    {crumb.label}
                  </Link>
                ) : (
                  <span className="font-semibold text-[#4F46E5] whitespace-nowrap">{crumb.label}</span>
                )}
              </React.Fragment>
            ))}
          </nav>
        )}
        <h1 className="font-display text-base font-bold tracking-tight text-[#1E1B4B] sm:text-xl">
          {title}
        </h1>
        {description && <p className="mt-0.5 text-[11px] sm:text-xs text-slate-600 leading-snug">{description}</p>}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">{actions}</div>
      )}
    </div>
  );
}
