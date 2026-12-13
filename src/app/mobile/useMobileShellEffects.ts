/** Route-level phone behaviours: remember recents and swipe from the left edge to go back. */
import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router";
import { parentPath } from "./nav";
import { pushRecent } from "./recents";

const EDGE_PX = 24;
const TRIGGER_PX = 80;

export function useMobileShellEffects(enabled: boolean) {
  const { pathname } = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (enabled) pushRecent(pathname);
  }, [enabled, pathname]);

  useEffect(() => {
    const parent = parentPath(pathname);
    if (!enabled || !parent) return;
    let start: { x: number; y: number } | null = null;
    const down = (e: TouchEvent) => {
      const t = e.touches[0];
      start = t.clientX <= EDGE_PX ? { x: t.clientX, y: t.clientY } : null;
    };
    const up = (e: TouchEvent) => {
      const t = e.changedTouches[0];
      if (start && t.clientX - start.x > TRIGGER_PX && Math.abs(t.clientY - start.y) < TRIGGER_PX) {
        if ((window.history.state?.idx ?? 0) > 0) navigate(-1);
        else navigate(parent);
      }
      start = null;
    };
    // iOS Safari already has its own edge swipe; only add one where there is no browser chrome.
    if (!window.matchMedia?.("(display-mode: standalone)").matches) return;
    document.addEventListener("touchstart", down, { passive: true });
    document.addEventListener("touchend", up, { passive: true });
    return () => {
      document.removeEventListener("touchstart", down);
      document.removeEventListener("touchend", up);
    };
  }, [enabled, pathname, navigate]);
}
