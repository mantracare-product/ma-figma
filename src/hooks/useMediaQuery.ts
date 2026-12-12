import { useSyncExternalStore } from "react";

/**
 * Single source of truth for breakpoints. These mirror Tailwind's defaults
 * (sm 640, md 768, lg 1024, xl 1280) so JS and CSS never disagree.
 */
export const BREAKPOINTS = { sm: 640, md: 768, lg: 1024, xl: 1280 } as const;

/**
 * Subscribes to a CSS media query via matchMedia (no resize listeners, so no
 * layout thrash). Returns `defaultValue` when matchMedia is unavailable.
 */
export function useMediaQuery(query: string, defaultValue = false): boolean {
  return useSyncExternalStore(
    (onChange) => {
      if (typeof window === "undefined" || !window.matchMedia) return () => {};
      const mql = window.matchMedia(query);
      mql.addEventListener("change", onChange);
      return () => mql.removeEventListener("change", onChange);
    },
    () =>
      typeof window !== "undefined" && window.matchMedia
        ? window.matchMedia(query).matches
        : defaultValue,
    () => defaultValue,
  );
}

/** True at >= lg (1024px): the desktop shell with the docked sidebar. */
export function useIsDesktopNav(): boolean {
  return useMediaQuery(`(min-width: ${BREAKPOINTS.lg}px)`, true);
}
