/**
 * Theme preference logic (pure, framework-free so it can be unit tested).
 *
 * The only thing persisted client-side is the user's preference: a non-sensitive
 * string that is one of "light" | "dark" | "system".
 */

export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

export const THEME_STORAGE_KEY = "mantraassist-theme";
export const DEFAULT_THEME_PREFERENCE: ThemePreference = "system";
export const THEME_COLOR_META: Record<ResolvedTheme, string> = {
  light: "#fafafa",
  dark: "#0F172A",
};

/** Validates an untrusted value (e.g. from localStorage). Anything else falls back to the default. */
export function parseThemePreference(raw: unknown): ThemePreference {
  return raw === "light" || raw === "dark" || raw === "system" ? raw : DEFAULT_THEME_PREFERENCE;
}

export function resolveTheme(preference: ThemePreference, systemPrefersDark: boolean): ResolvedTheme {
  if (preference === "system") return systemPrefersDark ? "dark" : "light";
  return preference;
}

type StorageLike = Pick<Storage, "getItem" | "setItem">;

/** Reads the stored preference. Storage can throw (private mode, blocked cookies): never let it break the app. */
export function readStoredThemePreference(storage?: StorageLike | null): ThemePreference {
  try {
    const s = storage ?? (typeof window !== "undefined" ? window.localStorage : null);
    return parseThemePreference(s ? s.getItem(THEME_STORAGE_KEY) : null);
  } catch {
    return DEFAULT_THEME_PREFERENCE;
  }
}

export function writeStoredThemePreference(preference: ThemePreference, storage?: StorageLike | null): void {
  try {
    const s = storage ?? (typeof window !== "undefined" ? window.localStorage : null);
    s?.setItem(THEME_STORAGE_KEY, preference);
  } catch {
    /* ignore: the preference simply won't persist */
  }
}

export const DARK_MEDIA_QUERY = "(prefers-color-scheme: dark)";

export function systemPrefersDark(win: Pick<Window, "matchMedia"> | undefined = typeof window !== "undefined" ? window : undefined): boolean {
  try {
    return !!win?.matchMedia?.(DARK_MEDIA_QUERY).matches;
  } catch {
    return false;
  }
}

/**
 * Applies the resolved theme to the document: a single `data-theme` attribute, the
 * `dark` class (Tailwind `dark:` variant + .dark token block), `color-scheme` so
 * native controls/scrollbars match, and `<meta name="theme-color">`.
 */
export function applyResolvedTheme(resolved: ResolvedTheme, doc: Document = document): void {
  const root = doc.documentElement;
  root.setAttribute("data-theme", resolved);
  root.classList.toggle("dark", resolved === "dark");
  root.style.colorScheme = resolved;
  let meta = doc.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!meta) {
    meta = doc.createElement("meta");
    meta.name = "theme-color";
    doc.head.appendChild(meta);
  }
  meta.content = THEME_COLOR_META[resolved];
}
