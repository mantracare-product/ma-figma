import { ReactNode, RefObject, useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface MobileSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  /** Right-aligned header control (e.g. a Reset text button). */
  headerAction?: ReactNode;
  /** Sticky footer content. */
  footer?: ReactNode;
  /**
   * Element to refocus on close. Pass a ref whose `.current` is set to null to
   * skip focus return (used when the chosen action opens another overlay).
   * Without this prop focus returns to whatever was focused before opening.
   */
  returnFocusRef?: RefObject<HTMLElement | null>;
  /**
   * Keep children mounted (hidden) while closed. The overflow sheet hosts page
   * action nodes that own their own modals/menus, which must survive the sheet
   * closing after an action is chosen.
   */
  keepMounted?: boolean;
  bodyClassName?: string;
  children: ReactNode;
}

/**
 * Mobile bottom sheet: portal to body, scrim, drag handle, rounded-t-3xl,
 * max-height 88vh, safe-area bottom padding, body scroll lock, Esc / scrim
 * close, focus trap and focus return. The Radix dialog behind ui/sheet.tsx
 * unmounts its content on close, so a small portal sheet is used instead.
 */
export function MobileSheet({
  open,
  onClose,
  title,
  headerAction,
  footer,
  returnFocusRef,
  keepMounted = false,
  bodyClassName = "",
  children,
}: MobileSheetProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const focusables = () =>
      Array.from(panel?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []).filter(
        (n) => n.offsetParent !== null || n === document.activeElement,
      );
    const raf = requestAnimationFrame(() => (focusables()[0] ?? panel)?.focus());

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (e.key !== "Tab") return;
      const items = focusables();
      if (items.length === 0) {
        e.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("keydown", onKeyDown, true);
      document.body.style.overflow = prevOverflow;
      const target = returnFocusRef ? returnFocusRef.current : previouslyFocused;
      target?.focus?.();
    };
  }, [open, returnFocusRef]);

  if (!open && !keepMounted) return null;
  if (typeof document === "undefined") return null;

  return createPortal(
    <div hidden={!open} className="md:hidden" data-mobile-sheet={open ? "open" : "closed"}>
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 z-50 bg-scrim/50 animate-in fade-in-0 duration-200"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="fixed inset-x-0 bottom-0 z-50 flex max-h-[88vh] flex-col rounded-t-3xl bg-surface shadow-2xl outline-none animate-in slide-in-from-bottom duration-200 motion-reduce:animate-none"
        style={{ fontFamily: "Outfit, sans-serif" }}
      >
        <div className="flex shrink-0 justify-center pt-2.5 pb-1" aria-hidden="true">
          <span className="h-1 w-10 rounded-full bg-border" />
        </div>
        <div className="flex shrink-0 items-center justify-between gap-3 px-4 pb-2 pt-1">
          <h2 id={titleId} className="text-[17px] font-bold text-fg-alt">
            {title}
          </h2>
          {headerAction}
        </div>
        <div className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-3 ${bodyClassName}`}>
          {children}
        </div>
        {footer ? (
          <div className="shrink-0 border-t border-border bg-surface px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))]">
            {footer}
          </div>
        ) : (
          <div className="shrink-0 pb-[env(safe-area-inset-bottom)]" />
        )}
      </div>
    </div>,
    document.body,
  );
}

export default MobileSheet;
