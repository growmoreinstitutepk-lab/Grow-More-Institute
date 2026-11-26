import * as React from 'react';
import { cn } from '@/lib/utils';

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          'flex h-9 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-sm text-[#17233B] placeholder:text-[#64748B]/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B55F4] focus-visible:border-[#5B55F4] disabled:cursor-not-allowed disabled:bg-[#F3F6FC] disabled:opacity-60',
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = 'Input';
