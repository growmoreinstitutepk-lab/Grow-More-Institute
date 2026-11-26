import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-xl text-sm font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B55F4] focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98] cursor-pointer',
  {
    variants: {
      variant: {
        default: 'bg-[#25205B] text-white shadow-xs hover:bg-[#37308B]',
        primary: 'bg-[#5B55F4] text-white shadow-xs hover:bg-[#4A44E0]',
        destructive: 'bg-[#EF4444] text-white shadow-xs hover:bg-[#DC2626]',
        outline: 'border border-[#E2E8F0] bg-white text-[#17233B] hover:bg-[#F3F6FC] hover:border-[#CBD5E1]',
        secondary: 'bg-[#F3F6FC] text-[#17233B] border border-[#E2E8F0] hover:bg-[#E2E8F0]/70',
        ghost: 'text-[#17233B] hover:bg-[#F3F6FC]',
        link: 'text-[#5B55F4] underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-9 px-4 py-2',
        sm: 'h-8 px-3 py-1.5 text-xs',
        lg: 'h-10 px-5 py-2.5',
        icon: 'h-9 w-9',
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
