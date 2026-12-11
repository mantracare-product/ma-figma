import { createContext, useContext, useState, useEffect, useLayoutEffect, useCallback, ReactNode } from "react";
import {
  ThemePreference,
  ResolvedTheme,
  DARK_MEDIA_QUERY,
  readStoredThemePreference,
  writeStoredThemePreference,
  resolveTheme,
  systemPrefersDark,
  applyResolvedTheme,
} from "../../lib/theme";

export type { ThemePreference, ResolvedTheme };

interface ThemeContextType {
  /** User preference: "light" | "dark" | "system" (persisted, default "system"). */
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
  /** What is actually applied right now ("system" resolved against the OS setting). */
  resolvedTheme: ResolvedTheme;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<ThemePreference>(() => readStoredThemePreference());
  const [systemDark, setSystemDark] = useState<boolean>(() => systemPrefersDark());

  // Follow the OS setting live; the listener is cleaned up on unmount.
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mql = window.matchMedia(DARK_MEDIA_QUERY);
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    setSystemDark(mql.matches);
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, []);

  const resolvedTheme: ResolvedTheme = resolveTheme(preference, systemDark);

  // Single attribute on <html> (+ dark class, color-scheme, theme-color). Colour-only, <=150ms,
  // transition that is skipped for prefers-reduced-motion.
  useLayoutEffect(() => {
    const root = document.documentElement;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const changing = root.getAttribute("data-theme") && root.getAttribute("data-theme") !== resolvedTheme;
    if (changing && !reduce) {
      root.classList.add("theme-transition");
      window.setTimeout(() => root.classList.remove("theme-transition"), 160);
    }
    applyResolvedTheme(resolvedTheme);
  }, [resolvedTheme]);


  // Printed/exported output must always be light, whatever the on-screen theme is (tokens.css also
  // pins Classic light under @media print).
  useEffect(() => {
    const before = () => applyResolvedTheme("light");
    const after = () => applyResolvedTheme(resolvedTheme);
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, [resolvedTheme]);

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
    writeStoredThemePreference(next);
  }, []);


  return (
    <ThemeContext.Provider value={{ preference, setPreference, resolvedTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
}
