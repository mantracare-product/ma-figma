import React from "react";
import { motion, HTMLMotionProps } from "motion/react";

export interface PillButtonProps extends HTMLMotionProps<"button"> {
  variant?: "primary" | "navy" | "secondary" | "outline" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  icon?: React.ReactNode;
  iconPosition?: "left" | "right";
  children: React.ReactNode;
  className?: string;
  loading?: boolean;
}

export const PillButton: React.FC<PillButtonProps> = ({
  variant = "navy",
  size = "md",
  icon,
  iconPosition = "left",
  children,
  className = "",
  loading = false,
  disabled,
  ...props
}) => {
  const variantStyles = {
    navy: "bg-gradient-to-r from-brand-navy to-brand-navy-2 text-fg-on-emphasis shadow-sm hover:shadow-md hover:from-emphasis-soft-alt7 hover:to-emphasis-muted-alt5",
    primary: "bg-gradient-to-r from-brand to-primary-500-alt text-fg-on-emphasis shadow-sm hover:shadow-md hover:from-primary-800-alt4 hover:to-primary-600-alt",
    secondary: "bg-surface/80 hover:bg-surface text-fg-display border border-line shadow-2xs",
    outline: "bg-transparent hover:bg-surface-muted text-fg-body hover:text-fg-display border border-line",
    ghost: "bg-transparent hover:bg-surface-muted/70 text-fg-body hover:text-fg-display",
    danger: "bg-gradient-to-r from-danger-500-alt to-danger-600-alt text-fg-on-emphasis shadow-sm hover:shadow-md",
  };

  const sizeStyles = {
    sm: "px-3.5 py-1.5 text-xs gap-1.5",
    md: "px-5 py-2 text-xs font-semibold gap-2",
    lg: "px-6 py-2.5 text-sm font-semibold gap-2.5",
  };

  return (
    <motion.button
      whileHover={{ scale: disabled || loading ? 1 : 1.02 }}
      whileTap={{ scale: disabled || loading ? 1 : 0.98 }}
      transition={{ type: "spring", stiffness: 400, damping: 25 }}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center rounded-full transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
        variantStyles[variant]
      } ${sizeStyles[size]} ${className}`}
      {...props}
    >
      {loading ? (
        <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
      ) : (
        <>
          {icon && iconPosition === "left" && <span className="flex-shrink-0">{icon}</span>}
          <span>{children}</span>
          {icon && iconPosition === "right" && <span className="flex-shrink-0">{icon}</span>}
        </>
      )}
    </motion.button>
  );
};

export default PillButton;
