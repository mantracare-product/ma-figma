import React, { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";

/**
 * Shared premium dialog base (480px / 520px, 16px radius, 28px padding).
 * Used by the billing Cancel/Pause plan popup and the Integrations test-call popups.
 * Focus trap, Esc to close, focus returns to the trigger, reduced-motion aware.
 */

export const dialogBtn = {
  base: "h-11 px-5 rounded-[10px] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-50 disabled:cursor-not-allowed",
  primary: "bg-emphasis-soft-alt3 hover:bg-emphasis text-fg-on-emphasis border border-emphasis-soft-alt3",
  secondary: "bg-surface hover:bg-surface-subtle text-fg-soft-alt border border-line",
  danger: "bg-surface hover:bg-danger-50 text-danger-fg-700-alt border border-line hover:border-danger-200",
  dangerSolid: "bg-danger-700-alt hover:bg-danger-800-alt text-fg-on-emphasis border border-danger-700-alt",
  ghost: "h-10 bg-transparent hover:bg-surface-muted text-fg-muted-alt2 border border-transparent",
} as const;

/** Info panel: #F8FAFC, 1px #E8ECF1, 12px radius, 16px padding, 20px icon + 12px gap. */
export function DialogPanel({ icon, children, className = "" }: { icon?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <div className={`flex items-start gap-3 p-4 rounded-xl bg-surface-subtle border border-line-alt3 ${className}`}>
      {icon && <span className="w-5 h-5 shrink-0 mt-0.5 text-fg-tertiary-alt2 [&>svg]:w-5 [&>svg]:h-5">{icon}</span>}
      <div className="min-w-0 flex-1 text-sm leading-[22px] text-fg-tertiary-alt2">{children}</div>
    </div>
  );
}

const FOCUSABLE = 'a[href],button:not([disabled]),textarea,input,select,[tabindex]:not([tabindex="-1"])';

interface Props {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  size?: "md" | "lg";
  minHeight?: number;
  footer?: React.ReactNode;
  hideClose?: boolean;
  children: React.ReactNode;
}

export default function PremiumDialog({ open, onClose, title, subtitle, size = "md", minHeight, footer, hideClose, children }: Props) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const returnTo = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    returnTo.current = document.activeElement as HTMLElement | null;
    const node = dialogRef.current;
    const first = node?.querySelector<HTMLElement>(FOCUSABLE);
    (first || node)?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.key !== "Tab" || !node) return;
      const items = Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null);
      if (items.length === 0) return;
      const firstEl = items[0];
      const lastEl = items[items.length - 1];
      if (e.shiftKey && document.activeElement === firstEl) {
        e.preventDefault();
        lastEl.focus();
      } else if (!e.shiftKey && document.activeElement === lastEl) {
        e.preventDefault();
        firstEl.focus();
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      returnTo.current?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[3000] flex items-center justify-center p-4"
      style={{ background: "rgba(15,23,42,.45)", backdropFilter: "blur(2px)", animation: "pd-fade 160ms ease-out" }}
      onClick={onClose}
    >
      <style>{`
        @keyframes pd-fade { from { opacity: 0 } to { opacity: 1 } }
        @keyframes pd-rise { from { opacity: 0; transform: translateY(8px) } to { opacity: 1; transform: none } }
        @media (prefers-reduced-motion: reduce) { .pd-dialog, .pd-dialog * { animation: none !important; transition: none !important; } }
      `}</style>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="pd-dialog relative bg-surface flex flex-col outline-none"
        style={{
          width: `min(${size === "lg" ? 520 : 480}px, 100vw - 32px)`,
          minHeight,
          maxHeight: "calc(100vh - 32px)",
          padding: 28,
          borderRadius: 16,
          border: "1px solid #E8ECF1",
          boxShadow: "0 24px 48px -12px rgba(15,23,42,.25)",
          fontFamily: "DM Sans, sans-serif",
          animation: "pd-rise 160ms ease-out",
        }}
      >
        {!hideClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute top-5 right-5 w-8 h-8 rounded-lg flex items-center justify-center text-fg-muted-alt2 hover:bg-surface-muted cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <X className="w-4 h-4" />
          </button>
        )}
        <h2 id={titleId} className="m-0 pr-10 text-xl leading-7 font-semibold text-fg-soft-alt" style={{ fontFamily: "Outfit, sans-serif" }}>
          {title}
        </h2>
        {subtitle && <p className="m-0 mt-2 text-sm leading-[22px] text-fg-muted-alt2">{subtitle}</p>}
        <div className="mt-6 flex-1 min-h-0 overflow-y-auto flex flex-col gap-4 text-sm leading-[22px] text-fg-tertiary-alt2">{children}</div>
        {footer && (
          <div className="mt-7 flex items-center justify-end gap-3 max-[479px]:flex-col-reverse max-[479px]:items-stretch [&>button]:max-[479px]:w-full">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
