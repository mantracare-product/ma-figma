import { ButtonHTMLAttributes, forwardRef } from "react";
import { Loader2 } from "lucide-react";
import { VariantProps, cva } from "class-variance-authority";
import { cn } from "./utils";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 select-none",
  {
    variants: {
      variant: {
        primary: "bg-gradient-to-r from-brand-navy to-brand-navy-2 hover:from-emphasis-soft-alt7 hover:to-emphasis-muted-alt5 text-fg-on-emphasis shadow-xs hover:shadow-sm",
        blue: "bg-gradient-to-r from-brand to-primary-500-alt hover:from-primary-800-alt4 hover:to-primary-600-alt text-fg-on-emphasis shadow-xs hover:shadow-sm",
        secondary: "bg-surface/80 hover:bg-surface text-fg-display border border-line shadow-2xs",
        outline: "border border-line/90 bg-surface/60 hover:bg-surface text-fg-body hover:text-fg-display shadow-2xs",
        ghost: "text-fg-body hover:text-fg-display hover:bg-surface-muted/70",
        destructive: "bg-gradient-to-r from-danger-600 to-accent-rose-600 text-fg-on-emphasis hover:from-danger-700 hover:to-accent-rose-700 shadow-xs",
      },
      size: {
        sm: "px-3.5 py-1.5 text-xs h-8",
        md: "px-4.5 py-2 text-xs h-9",
        lg: "px-6 py-2.5 text-sm h-11",
        icon: "h-9 w-9 p-0 rounded-full",
        default: "px-4.5 py-2 text-xs h-9",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  }
);

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant, size, loading, children, className, disabled, ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(buttonVariants({ variant, size, className }))}
        disabled={disabled || loading}
        {...props}
      >
        {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
        {children}
      </button>
    );
  }
);

Button.displayName = "Button";

export default Button;
