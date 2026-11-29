import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg text-[13px] font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98] cursor-pointer',
  {
    variants: {
      variant: {
        default: 'bg-gradient-to-r from-[#1E1B4B] to-[#312E81] text-white shadow-xs hover:from-[#2E2A6E] hover:to-[#4338CA]',
        primary: 'bg-gradient-to-r from-[#4F46E5] to-[#6366F1] text-white shadow-sm shadow-[#4F46E5]/20 hover:from-[#4338CA] hover:to-[#4F46E5]',
        destructive: 'bg-gradient-to-r from-[#EF4444] to-[#F43F5E] text-white shadow-xs hover:from-[#DC2626] hover:to-[#E11D48]',
        outline: 'border border-slate-200/90 bg-white text-slate-800 hover:bg-[#F5F7FF] hover:border-[#4F46E5]/35 hover:text-[#312E81]',
        secondary: 'bg-[#EEF2FF] text-[#3730A3] border border-[#C7D2FE]/60 hover:bg-[#E0E7FF]',
        ghost: 'text-slate-700 hover:bg-[#EEF2FF]/70 hover:text-[#312E81]',
        link: 'text-[#4F46E5] underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-9 px-3.5 py-1.5',
        sm: 'h-8 px-2.5 py-1 text-xs',
        lg: 'h-10 px-4 py-2 text-sm',
        icon: 'h-8 w-8',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';
