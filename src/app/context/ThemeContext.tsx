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
import { dataUrlToFile, loadCustomThemes, storeCustomThemes, addCustomTheme, customImageKey, toConfig, type ThemeFile, type CustomTheme } from "../../theme/themeFile";
import { withPreset } from "../../theme/presetSwitch";

export type { ThemePreference, ResolvedTheme };

interface ThemeContextType {
  config: ThemeConfig;
  /** User preference: "light" | "dark" | "system" (persisted, default "light"). */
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
  customThemes: CustomTheme[];
  /** Applies a validated theme file; pass the id when it is a saved one. Rejects with a readable message. */
  applyTheme: (theme: ThemeFile, customId?: string) => Promise<void>;
  /** Returns the new entry's id. */
  saveCustomTheme: (theme: ThemeFile) => Promise<string>;
  deleteCustomTheme: (id: string) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

/** Themes only apply to the Client MantraAssist app — never to Admin, Patient Portal, or AI Reception. */
const THEME_EXCLUDED_RE = /^\/(admin|patient|reception)(\/|$)/i;
const getPathname = () => (typeof window !== "undefined" ? window.location.pathname : "/");

function resetRootToDefaultLight(root: HTMLElement, appliedVars: string[]) {
  root.setAttribute("data-theme", "light");
  root.classList.remove("dark");
  root.style.colorScheme = "light";
  root.removeAttribute("data-preset");
  root.removeAttribute("data-bg");
  root.removeAttribute("data-glass");
  root.classList.remove("theme-transition");
  for (const name of appliedVars) root.style.removeProperty(name);
  root.style.removeProperty("--app-bg");
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", "#fafafa");
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<ThemeConfig>(() => loadConfig());
  const [systemDark, setSystemDark] = useState<boolean>(() => systemPrefersDark());
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [imageVersion, setImageVersion] = useState(0);
  const appliedVars = useRef<string[]>([]);
  const [customThemes, setCustomThemes] = useState<CustomTheme[]>(() => loadCustomThemes());
  const [pathname, setPathname] = useState<string>(() => getPathname());

  // Track client-side navigation (React Router sits inside ThemeProvider).
  useEffect(() => {
    if (typeof window === "undefined") return;
    const sync = () => setPathname(window.location.pathname);
    const origPush = window.history.pushState;
    const origReplace = window.history.replaceState;
    window.history.pushState = function (...args) {
      origPush.apply(this, args);
      sync();
    };
    window.history.replaceState = function (...args) {
      origReplace.apply(this, args);
      sync();
    };
    window.addEventListener("popstate", sync);
    return () => {
      window.history.pushState = origPush;
      window.history.replaceState = origReplace;
      window.removeEventListener("popstate", sync);
    };
  }, []);

  const isExcludedRoute = THEME_EXCLUDED_RE.test(pathname);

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
    if (isExcludedRoute) {
      resetRootToDefaultLight(root, appliedVars.current);
      appliedVars.current = [];
      saveConfig(config);
      try { localStorage.setItem(BOOT_KEY, JSON.stringify(buildBootCache(config))); } catch { /* ignore */ }
      return;
    }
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
    root.toggleAttribute("data-glass", boot.glass);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", canvas);
    saveConfig(config);
    try { localStorage.setItem(BOOT_KEY, JSON.stringify(boot)); } catch { /* first paint falls back to defaults */ }
  }, [config, resolvedTheme, imageUrl, isExcludedRoute]);

  // Printed/exported output must always be light, whatever the on-screen theme is (tokens.css also
  // pins Classic light under @media print).
  useEffect(() => {
    const before = () => applyResolvedTheme("light");
    const after = () => applyResolvedTheme(isExcludedRoute ? "light" : resolvedTheme);
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, [resolvedTheme, isExcludedRoute]);

  const update = useCallback((patch: (c: ThemeConfig) => ThemeConfig) => setConfig((c) => parseConfig(patch(c))), []);
  const setPreference = useCallback((mode: ThemePreference) => update((c) => ({ ...c, mode })), [update]);
  // A new preset starts from its own colours.
  // Glass presets start on their ambient glow with glass on; leaving one removes what it added.
  const setPreset = useCallback((preset: string) => update((c) => withPreset(c, preset)), [update]);

  const setColor = useCallback((which: "primary" | "secondary", hex: string | undefined) => update((c) => ({ ...c, custom: undefined, [which]: hex })), [update]);
  const setBackground = useCallback((patch: Partial<BackgroundConfig>) => update((c) => ({ ...c, custom: undefined, background: { ...c.background, ...patch } })), [update]);
  const uploadImage = useCallback(async (file: File) => {
    const blob = await processImage(file);
    try { await saveImage(blob); } catch { throw new Error("This browser would not store the image."); }
    setImageVersion((v) => v + 1);
    update((c) => ({ ...c, custom: undefined, background: { ...c.background, type: "image", value: undefined } }));
  }, [update]);
  const removeBackground = useCallback(() => {
    void deleteImage();
    update((c) => ({ ...c, custom: undefined, background: DEFAULT_BACKGROUND }));
  }, [update]);
  const replaceConfig = useCallback((next: ThemeConfig) => setConfig(parseConfig(next)), []);
  const resetTheme = useCallback(() => { void deleteImage(); setConfig(DEFAULT_CONFIG); }, []);

  /** Decodes a file's image and re-encodes it through the upload pipeline; the raw string is never stored. */
  const storeImage = async (dataUrl: string, key?: string) => {
    const blob = await processImage(dataUrlToFile(dataUrl));
    try { await saveImage(blob, key); } catch { throw new Error("This browser would not store the image."); }
  };
  const applyTheme = useCallback(async (theme: ThemeFile, customId?: string) => {
    if (theme.background.type === "image") {
      if (theme.image) await storeImage(theme.image);
      else {
        const saved = customId ? await loadImage(customImageKey(customId)) : undefined;
        if (!saved) throw new Error("The background image for this theme is no longer stored in this browser.");
        await saveImage(saved);
      }
      setImageVersion((v) => v + 1);
    }
    setConfig(parseConfig({ ...toConfig(theme), custom: customId }));
  }, []);
  const saveCustomTheme = useCallback(async (theme: ThemeFile) => {
    const { list, added } = addCustomTheme(loadCustomThemes(), theme);
    if (theme.image) await storeImage(theme.image, customImageKey(added.id));
    storeCustomThemes(list);
    setCustomThemes(list);
    return added.id;
  }, []);
  const deleteCustomTheme = useCallback((id: string) => {
    const list = loadCustomThemes().filter((t) => t.id !== id);
    storeCustomThemes(list);
    setCustomThemes(list);
    void deleteImage(customImageKey(id));
    setConfig((c) => (c.custom === id ? parseConfig({ ...c, custom: undefined }) : c));
  }, []);

  return (
    <ThemeContext.Provider value={{
      customThemes, applyTheme, saveCustomTheme, deleteCustomTheme,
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
