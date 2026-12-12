import { ReactNode, RefObject, useEffect, useRef } from "react";
import { useLocation } from "react-router";
import { useSidebar } from "../../context/SidebarContext";
import { useIsDesktopNav } from "../../../hooks/useMediaQuery";

export const MOBILE_NAV_ID = "app-nav-drawer";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Wraps the docked sidebar. At >= lg it renders `display: contents`, i.e. it is
 * layout-invisible and the desktop shell is unchanged. Below lg it becomes an
 * off-canvas drawer with scrim, focus trap, ESC / scrim close, body scroll lock
 * and focus restoration to the hamburger trigger.
 */
export default function MobileNavDrawer({
  children,
  triggerRef,
}: {
  children: ReactNode;
  triggerRef: RefObject<HTMLButtonElement | null>;
}) {
  const { mobileNavOpen, setMobileNavOpen } = useSidebar();
  const isDesktop = useIsDesktopNav();
  const open = !isDesktop && mobileNavOpen;
  const panelRef = useRef<HTMLDivElement>(null);
  const location = useLocation();

  // Close after navigating, and whenever we cross into the desktop layout.
  useEffect(() => {
    setMobileNavOpen(false);
  }, [location.pathname, location.search, setMobileNavOpen]);
  useEffect(() => {
    if (isDesktop) setMobileNavOpen(false);
  }, [isDesktop, setMobileNavOpen]);

  // `inert` keeps the closed drawer out of the tab order and accessibility tree
  // (no `visibility:hidden` here: it transitions on children and blocks focus on open).
  useEffect(() => {
    const el = panelRef.current;
    if (!el) return;
    if (!isDesktop && !open) el.setAttribute("inert", "");
    else el.removeAttribute("inert");
  }, [open, isDesktop]);

  useEffect(() => {
    if (!open) return;
    const trigger = triggerRef.current;
    const panel = panelRef.current;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden"; // scroll lock

    const focusables = () =>
      Array.from(panel?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []).filter(
        (n) => n.offsetParent !== null || n === document.activeElement,
      );
    // Wait a frame so the inert/visibility changes from opening have been applied.
    const raf = requestAnimationFrame(() => (focusables()[0] ?? panel)?.focus());

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setMobileNavOpen(false);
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
      trigger?.focus(); // restore focus to the trigger
    };
  }, [open, setMobileNavOpen, triggerRef]);

  return (
    <>
      <div
        aria-hidden="true"
        onClick={() => setMobileNavOpen(false)}
        className={`lg:hidden fixed inset-0 z-[60] bg-emphasis/50 transition-opacity duration-200 motion-reduce:transition-none ${
          open ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      />
      <div
        id={MOBILE_NAV_ID}
        ref={panelRef}
        tabIndex={-1}
        role={isDesktop ? undefined : "dialog"}
        aria-modal={isDesktop ? undefined : open}
        aria-label={isDesktop ? undefined : "Main navigation"}
        className={[
          "lg:contents",
          "max-lg:fixed max-lg:inset-y-0 max-lg:left-0 max-lg:z-[70] max-lg:flex max-lg:h-dvh max-lg:w-64 max-lg:max-w-[85vw]",
          "max-lg:bg-surface max-lg:shadow-2xl max-lg:outline-none max-lg:pl-[env(safe-area-inset-left)]",
          "max-lg:transition-transform max-lg:duration-200 motion-reduce:max-lg:transition-none",
          open ? "max-lg:translate-x-0" : "max-lg:-translate-x-full",
        ].join(" ")}
      >
        {children}
      </div>
    </>
  );
}
