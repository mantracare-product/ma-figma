/**
 * The phone sheet: drag handle, drag-to-dismiss, backdrop, focus trap, ESC, sticky footer.
 * Android back closes it because the owner backs it with a history entry (see useSheetRoute).
 */
import { PointerEvent, ReactNode, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
const DISMISS_PX = 96;

export interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  /** "full" covers the screen below the status bar. */
  size?: "auto" | "full";
}

export default function BottomSheet({ open, onClose, title, children, footer, size = "auto" }: BottomSheetProps) {
  const panel = useRef<HTMLDivElement>(null);
  const start = useRef<number | null>(null);
  const [drag, setDrag] = useState(0);
  const titleId = useId();
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    if (!open) return;
    setDrag(0);
    const returnTo = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const raf = requestAnimationFrame(() => {
      if (!panel.current?.contains(document.activeElement)) panel.current?.focus();
    });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return close.current();
      if (e.key !== "Tab" || !panel.current) return;
      const items = Array.from(panel.current.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || active === panel.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      returnTo?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  const onDown = (e: PointerEvent) => {
    if ((e.target as HTMLElement).closest("button")) return;
    start.current = e.clientY;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e: PointerEvent) => {
    if (start.current !== null) setDrag(Math.max(0, e.clientY - start.current));
  };
  const onUp = () => {
    start.current = null;
    if (drag > DISMISS_PX) close.current();
    else setDrag(0);
  };

  return createPortal(
    <div className="m-sheet-root fixed inset-0 z-[200] flex items-end justify-center">
      <div aria-hidden="true" className="m-sheet-scrim absolute inset-0 bg-scrim/50" onClick={() => close.current()} />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`m-sheet relative flex w-full max-w-[640px] flex-col rounded-t-[24px] shadow-2xl outline-none ${
          size === "full" ? "h-[calc(100dvh-env(safe-area-inset-top)-8px)]" : "max-h-[88dvh]"
        }`}
        style={drag ? { transform: `translateY(${drag}px)`, transition: "none" } : undefined}
      >
        <div className="shrink-0 touch-none" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
          <div aria-hidden="true" className="m-sheet-handle mx-auto mt-2 h-1 w-10 rounded-full" />
          <div className="flex items-center justify-between gap-3 px-4 pb-2 pt-1">
            <h2 id={titleId} className="min-w-0 truncate font-display text-lg font-semibold text-fg">{title}</h2>
            <button type="button" aria-label="Close" onClick={() => close.current()} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-fg-muted">
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4">{children}</div>
        {footer && <div className="shrink-0 px-4 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))]">{footer}</div>}
        {!footer && <div className="shrink-0 h-[env(safe-area-inset-bottom)]" />}
      </div>
    </div>,
    document.body,
  );
}
