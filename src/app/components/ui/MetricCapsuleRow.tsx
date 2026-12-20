/**
 * MetricCapsuleRow.tsx
 * Path: src/app/components/ui/MetricCapsuleRow.tsx
 *
 * Thin, concise, single-row metric capsules (G4):
 * Pill-shaped strip (~40-44px height), small icon, uppercase label, value on the same line,
 * and a tiny muted sub-label at the right.
 * Arranged 4 in one row on desktop, wrapping to 2x2 and then 1 column on smaller screens.
 */

import React from "react";

export interface MetricCapsuleItem {
  id?: string;
  label: string; // Uppercase metric label, e.g. "TOTAL INVOICED"
  value: string | number; // e.g. "₹1,534.25" or "128"
  subLabel?: string; // e.g. "2 inv", "1 due", "All clear"
  icon?: React.ReactNode;
  dotColor?: string;
  onClick?: () => void;
  isActive?: boolean;
  valueColor?: string;
  subLabelColor?: string;
  className?: string;
  dataTestId?: string;
}

export interface MetricCapsuleRowProps {
  items: MetricCapsuleItem[];
  className?: string;
  gridClassName?: string;
  dataTestId?: string;
}

export function MetricCapsule({
  label,
  value,
  subLabel,
  icon,
  dotColor,
  onClick,
  isActive = false,
  valueColor,
  subLabelColor,
  className = "",
  dataTestId,
}: MetricCapsuleItem) {
  const isClickable = !!onClick;
  const Comp: any = isClickable ? "button" : "div";

  return (
    <Comp
      type={isClickable ? "button" : undefined}
      data-testid={dataTestId}
      onClick={onClick}
      className={`bg-surface border shadow-xs rounded-xl px-3 py-1.5 flex items-center gap-2 min-h-[38px] text-left transition-colors select-none ${
        isActive
          ? "border-primary-500 bg-primary-50/40 ring-1 ring-primary-500/20"
          : "border-border hover:border-line-strong"
      } ${isClickable ? "cursor-pointer hover:bg-surface-subtle" : "cursor-default"} ${className}`}
    >
      {/* Dot / Icon + Label */}
      <div className="flex items-center gap-1.5 shrink-0 min-w-0">
        {dotColor && (
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: dotColor }}
          />
        )}
        {icon && <span className="text-fg-subtle shrink-0">{icon}</span>}
        <span
          className="text-[10px] font-semibold uppercase tracking-wide shrink-0 whitespace-nowrap truncate"
          style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-subtle-alt4)" }}
        >
          {label}
        </span>
      </div>

      {/* Value */}
      <span
        className={`text-base font-bold flex-1 tabular-nums truncate ${
          subLabel ? "text-center" : "text-right"
        }`}
        style={{
          fontFamily: "DM Sans, sans-serif",
          color: valueColor || "var(--fg-max-alt)",
        }}
      >
        {value}
      </span>

      {/* Sub-label */}
      {subLabel && (
        <span
          className="text-[10px] shrink-0 whitespace-nowrap"
          style={{
            fontFamily: "Outfit, sans-serif",
            color: subLabelColor || "var(--fg-subtle-alt4)",
          }}
        >
          {subLabel}
        </span>
      )}
    </Comp>
  );
}

export default function MetricCapsuleRow({
  items,
  className = "",
  gridClassName,
  dataTestId,
}: MetricCapsuleRowProps) {
  const defaultGrid =
    items.length >= 5
      ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5"
      : items.length === 3
      ? "grid-cols-1 sm:grid-cols-3"
      : "grid-cols-1 md:grid-cols-2 lg:grid-cols-4";

  return (
    <div
      data-testid={dataTestId}
      className={`mtb-kpi-strip grid ${gridClassName || defaultGrid} gap-2 w-full ${className}`}
    >
      {items.map((item, idx) => (
        <MetricCapsule key={item.id || idx} {...item} />
      ))}
    </div>
  );
}

