import { createContext, useContext, useState, useEffect, useLayoutEffect, useCallback, useRef, ReactNode } from "react";
import {
  ThemePreference,
  ResolvedTheme,
  DARK_MEDIA_QUERY,
  resolveTheme,
  systemPrefersDark,
  applyResolvedTheme,
} from "../../lib/theme";
import { DEFAULT_CONFIG, DEFAULT_BACKGROUND, loadConfig, saveConfig, parseConfig, type ThemeConfig, type BackgroundConfig } from "../../theme/config";
import { getPreset, effectiveMode } from "../../theme/presets";
import { BOOT_KEY, buildBootCache } from "../../theme/boot";
import { processImage, saveImage, loadImage, deleteImage } from "../../theme/background";

export type { ThemePreference, ResolvedTheme };

interface ThemeContextType {
  config: ThemeConfig;
  /** User preference: "light" | "dark" | "system" (persisted, default "system"). */
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
  /** What is actually applied right now ("system" resolved; dark-only presets force dark). */
  resolvedTheme: ResolvedTheme;
  setPreset: (id: string) => void;
  setColor: (which: "primary" | "secondary", hex: string | undefined) => void;
  setBackground: (patch: Partial<BackgroundConfig>) => void;
  /** Processes, stores (IndexedDB) and applies an uploaded image. Rejects with a readable message. */
  uploadImage: (file: File) => Promise<void>;
  removeBackground: () => void;
  imageUrl: string | null;
  replaceConfig: (config: ThemeConfig) => void;
  resetTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<ThemeConfig>(() => loadConfig());
  const [systemDark, setSystemDark] = useState<boolean>(() => systemPrefersDark());
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [imageVersion, setImageVersion] = useState(0);
  const appliedVars = useRef<string[]>([]);

  // Follow the OS setting live; the listener is cleaned up on unmount.
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mql = window.matchMedia(DARK_MEDIA_QUERY);
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    setSystemDark(mql.matches);
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, []);

  const resolvedTheme: ResolvedTheme = effectiveMode(getPreset(config.preset), resolveTheme(config.mode, systemDark));

  // Uploaded image: object URL from IndexedDB, revoked whenever it changes.
  useEffect(() => {
    if (config.background.type !== "image") { setImageUrl(null); return; }
    let url: string | null = null;
    let cancelled = false;
    loadImage().then((blob) => {
      if (cancelled) return;
      if (!blob) { setImageUrl(null); return; } // deleted or storage blocked: plain canvas
      url = URL.createObjectURL(blob);
      setImageUrl(url);
    });
    return () => { cancelled = true; if (url) URL.revokeObjectURL(url); };
  }, [config.background.type, imageVersion]);

  useLayoutEffect(() => {
    const root = document.documentElement;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const changing = root.getAttribute("data-theme") &&
      (root.getAttribute("data-theme") !== resolvedTheme || root.getAttribute("data-preset") !== config.preset);
    if (changing && !reduce) {
      root.classList.add("theme-transition");
      window.setTimeout(() => root.classList.remove("theme-transition"), 160);
    }
    const boot = buildBootCache(config);
    const { vars, bg, canvas } = boot[resolvedTheme];
    root.setAttribute("data-preset", boot.preset);
    applyResolvedTheme(resolvedTheme);
    for (const name of appliedVars.current) root.style.removeProperty(name);
    for (const [name, value] of Object.entries(vars)) root.style.setProperty(name, value);
    appliedVars.current = Object.keys(vars);
    if (bg === "image" && imageUrl) root.style.setProperty("--app-bg", `url("${imageUrl}") center / cover no-repeat`);
    else if (bg === "image") root.style.removeProperty("--app-bg");
    const showBg = bg && (bg !== "image" || imageUrl);
    if (showBg) root.setAttribute("data-bg", bg); else root.removeAttribute("data-bg");
    root.toggleAttribute("data-glass", config.background.glass);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", canvas);
    saveConfig(config);
    try { localStorage.setItem(BOOT_KEY, JSON.stringify(boot)); } catch { /* first paint falls back to defaults */ }
  }, [config, resolvedTheme, imageUrl]);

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

  const update = useCallback((patch: (c: ThemeConfig) => ThemeConfig) => setConfig((c) => parseConfig(patch(c))), []);
  const setPreference = useCallback((mode: ThemePreference) => update((c) => ({ ...c, mode })), [update]);
  // A new preset starts from its own colours.
  // Glass presets start on their ambient glow with glass on; leaving one removes what it added.
  const setPreset = useCallback((preset: string) => update((c) => {
    let background = c.background;
    if (getPreset(preset).glass) {
      if (background.type === "none" || background.type === "ambient") background = { ...background, type: "ambient", value: undefined, glass: true };
    } else if (background.type === "ambient") background = { ...background, type: "none", glass: false };
    return { ...c, preset, primary: undefined, secondary: undefined, background };
  }), [update]);
  const setColor = useCallback((which: "primary" | "secondary", hex: string | undefined) => update((c) => ({ ...c, [which]: hex })), [update]);
  const setBackground = useCallback((patch: Partial<BackgroundConfig>) => update((c) => ({ ...c, background: { ...c.background, ...patch } })), [update]);
  const uploadImage = useCallback(async (file: File) => {
    const blob = await processImage(file);
    try { await saveImage(blob); } catch { throw new Error("This browser would not store the image."); }
    setImageVersion((v) => v + 1);
    update((c) => ({ ...c, background: { ...c.background, type: "image", value: undefined } }));
  }, [update]);
  const removeBackground = useCallback(() => {
    void deleteImage();
    update((c) => ({ ...c, background: { ...DEFAULT_BACKGROUND, glass: c.background.glass } }));
  }, [update]);
  const replaceConfig = useCallback((next: ThemeConfig) => setConfig(parseConfig(next)), []);
  const resetTheme = useCallback(() => { void deleteImage(); setConfig(DEFAULT_CONFIG); }, []);

  return (
    <ThemeContext.Provider value={{
      config, preference: config.mode, setPreference, resolvedTheme, setPreset, setColor, setBackground,
      uploadImage, removeBackground, imageUrl, replaceConfig, resetTheme,
    }}>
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
