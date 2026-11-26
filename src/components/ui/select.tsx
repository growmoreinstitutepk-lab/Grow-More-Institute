import * as React from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface SelectOption {
  value: string;
  label: string;
}

export interface NativeSelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  options?: SelectOption[];
}

export const Select = React.forwardRef<HTMLSelectElement, NativeSelectProps>(
  ({ className, children, options, ...props }, ref) => {
    return (
      <div className="relative w-full">
        <select
          ref={ref}
          className={cn(
            'h-9 w-full appearance-none rounded-xl border border-[#E2E8F0] bg-white pl-3 pr-8 text-sm text-[#17233B] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B55F4] focus-visible:border-[#5B55F4] disabled:cursor-not-allowed disabled:bg-[#F3F6FC] disabled:opacity-60 cursor-pointer',
            className
          )}
          {...props}
        >
          {options
            ? options.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))
            : children}
        </select>
        <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
      </div>
    );
  }
);
Select.displayName = 'Select';
