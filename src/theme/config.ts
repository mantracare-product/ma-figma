/**
 * Versioned theme configuration: the only thing the theme system persists (client-side; no patient
 * data, no server calls). Hand-rolled validation: every field of untrusted input is checked and
 * anything invalid falls back to the default.
 */
import { isHex } from "./color";
import { PRESETS, DEFAULT_PRESET_ID } from "./presets";
import { THEME_STORAGE_KEY as LEGACY_KEY, type ThemePreference } from "../lib/theme";

export const CONFIG_KEY = "mantraassist-theme-config";
export const CONFIG_VERSION = 3;

export type BackgroundType = "none" | "ambient" | "color" | "gradient" | "pattern" | "image";
export interface BackgroundConfig {
  type: BackgroundType;
  /** color: hex; gradient/pattern: id; image: unused (the blob lives in IndexedDB). */
  value?: string;
  blur: number; // 0..24 px
  dim: number; // 0..80 %
}

export interface ThemeConfig {
  version: 3;
  mode: ThemePreference;
  preset: string;
  primary?: string;
  secondary?: string;
  background: BackgroundConfig;
  /** Id of the imported theme in use; cleared by any change other than mode. */
  custom?: string;
}

export const DEFAULT_BACKGROUND: BackgroundConfig = { type: "none", blur: 0, dim: 0 };
export const DEFAULT_CONFIG: ThemeConfig = { version: 3, mode: "light", preset: DEFAULT_PRESET_ID, background: DEFAULT_BACKGROUND };

/** Light unless the user has explicitly chosen something else. */
export const parseMode = (v: unknown): ThemePreference => (v === "dark" || v === "system" ? v : "light");

const clamp = (v: unknown, min: number, max: number, fallback: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : fallback;

export function normalizeHex(v: unknown): string | undefined {
  if (!isHex(v)) return undefined;
  const h = v.slice(1).toLowerCase();
  return "#" + (h.length === 3 ? [...h].map((c) => c + c).join("") : h);
}

export function parseBackground(raw: unknown): BackgroundConfig {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const types: BackgroundType[] = ["none", "ambient", "color", "gradient", "pattern", "image"];
  let type = types.includes(r.type as BackgroundType) ? (r.type as BackgroundType) : "none";
  let value: string | undefined;
  if (type === "color") value = normalizeHex(r.value);
  else if ((type === "gradient" || type === "pattern") && typeof r.value === "string" && /^[a-z0-9-]{1,32}$/.test(r.value)) value = r.value;
  if ((type === "color" || type === "gradient" || type === "pattern") && !value) type = "none";
  return { type, ...(value ? { value } : {}), blur: clamp(r.blur, 0, 24, 0), dim: clamp(r.dim, 0, 80, 0) };
}

/** Validates any value into a complete config. */
export function parseConfig(raw: unknown): ThemeConfig {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const primary = normalizeHex(r.primary);
  const secondary = normalizeHex(r.secondary);
  return {
    version: CONFIG_VERSION,
    mode: parseMode(r.mode),
    preset: PRESETS.some((p) => p.id === r.preset) ? (r.preset as string) : DEFAULT_PRESET_ID,
    ...(primary ? { primary } : {}),
    ...(secondary ? { secondary } : {}),
    background: parseBackground(r.background),
    ...(typeof r.custom === "string" && /^[a-z0-9-]{1,40}$/.test(r.custom) ? { custom: r.custom } : {}),
  };
}

/** Before version 3 the untouched default was Classic following the device; it now means Classic light. */
function isOldDefault(r: Record<string, any>): boolean {
  const bg = r.background ?? {};
  return r.version !== CONFIG_VERSION && r.mode === "system" && (r.preset ?? DEFAULT_PRESET_ID) === DEFAULT_PRESET_ID
    && !r.primary && !r.secondary && (bg.type ?? "none") === "none" && !bg.blur && !bg.dim && !bg.glass;
}

type StorageLike = Pick<Storage, "getItem" | "setItem">;
const storageOrNull = (s?: StorageLike | null) => s ?? (typeof window !== "undefined" ? window.localStorage : null);

/** Reads the stored config, migrating older versions and the v1 key (a bare "light" | "dark" | "system" string). */
export function loadConfig(storage?: StorageLike | null): ThemeConfig {
  try {
    const s = storageOrNull(storage);
    if (!s) return DEFAULT_CONFIG;
    const json = s.getItem(CONFIG_KEY);
    if (json) {
      const raw = JSON.parse(json);
      return parseConfig(raw && typeof raw === "object" && isOldDefault(raw) ? { ...raw, mode: "light" } : raw);
    }
    // v1 wrote "system" without being asked, so only an explicit light or dark carries over.
    return { ...DEFAULT_CONFIG, mode: s.getItem(LEGACY_KEY) === "dark" ? "dark" : "light" };
  } catch {
    return DEFAULT_CONFIG;
  }
}

export function saveConfig(config: ThemeConfig, storage?: StorageLike | null): void {
  try {
    const s = storageOrNull(storage);
    s?.setItem(CONFIG_KEY, JSON.stringify(config));
    s?.setItem(LEGACY_KEY, config.mode); // keeps a rollback to v1 working
  } catch {
    /* ignore: the choice simply won't persist */
  }
}
