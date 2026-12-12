/**
 * The shareable theme file (.mantratheme.json) and the locally saved imported themes. A file only
 * names a built-in preset plus the customisations the engine already supports; every field of
 * untrusted input is checked and anything unexpected is rejected.
 */
import { PRESETS, getPreset } from "./presets";
import { GRADIENTS, PATTERNS } from "./background";
import { DEFAULT_CONFIG, normalizeHex, type BackgroundConfig, type ThemeConfig } from "./config";
import type { ThemePreference } from "../lib/theme";

export const THEME_FORMAT = "mantraassist-theme";
export const THEME_FILE_VERSION = 3;
export const MAX_FILE_BYTES = 2 * 1024 * 1024;
/** Longest accepted image data URL (about 1.4 MB of image). */
export const MAX_IMAGE_CHARS = 1_950_000;
export const CUSTOM_KEY = "mantraassist-custom-themes";
export const MAX_CUSTOM = 10;

export interface ThemeFile {
  format: typeof THEME_FORMAT;
  version: typeof THEME_FILE_VERSION;
  name: string;
  basePreset: string;
  mode: ThemePreference;
  primary?: string;
  secondary?: string;
  background: BackgroundConfig;
  /** data: URL, png/jpeg/webp only. */
  image?: string;
  createdAt?: string;
}

/** `theme` is present when the file is valid. */
export interface ParseResult {
  ok: boolean;
  theme?: ThemeFile;
  errors?: string[];
  unknownPreset?: string;
}

const KEYS = ["format", "version", "name", "basePreset", "mode", "primary", "secondary", "background", "image", "createdAt"];
const BACKGROUND_KEYS = ["type", "value", "blur", "dim", "glass"];
const IMAGE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const inRange = (v: unknown, max: number) => typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= max;

const nameError = (v: unknown): string | null => {
  if (typeof v !== "string" || !v.trim() || v.trim().length > 40) return "name must be 1 to 40 characters.";
  if (/[<>\u0000-\u001f\u007f]/.test(v) || /(javascript|data|https?):/i.test(v)) return "name must be plain text, without markup or links.";
  return null;
};

export function parseThemeFile(text: string, options: { useClassic?: boolean } = {}): ParseResult {
  const fail = (...errors: string[]): ParseResult => ({ ok: false, errors });
  if (text.length > MAX_FILE_BYTES) return fail("The file is larger than 2 MB.");
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return fail("This is not valid JSON."); }
  if (!isObject(raw)) return fail("The file must contain one theme object.");
  if (raw.format !== THEME_FORMAT) return fail(`This is not a MantraAssist theme (format must be "${THEME_FORMAT}").`);
  if (raw.version !== THEME_FILE_VERSION) return fail(`Unsupported version: expected ${THEME_FILE_VERSION}.`);

  const errors: string[] = [];
  const unknown = Object.keys(raw).filter((k) => !KEYS.includes(k));
  if (unknown.length) errors.push(`Unknown keys: ${unknown.slice(0, 5).join(", ").slice(0, 80)}.`);
  const bad = nameError(raw.name);
  if (bad) errors.push(bad);

  let preset = typeof raw.basePreset === "string" ? raw.basePreset : "";
  let unknownPreset: string | undefined;
  if (!PRESETS.some((p) => p.id === preset)) {
    if (options.useClassic) preset = "classic";
    else { unknownPreset = preset.slice(0, 32) || "(missing)"; errors.push(`Unknown basePreset "${unknownPreset}".`); }
  }
  if (!["light", "dark", "system"].includes(raw.mode as string)) errors.push("mode must be light, dark or system.");

  const colors: { primary?: string; secondary?: string } = {};
  for (const key of ["primary", "secondary"] as const) {
    if (raw[key] === undefined) continue;
    const hex = normalizeHex(raw[key]);
    if (hex) colors[key] = hex; else errors.push(`${key} must be a hex colour such as #1456f0.`);
  }

  let background: BackgroundConfig = { type: "none", blur: 0, dim: 0 };
  const bg = raw.background;
  if (!isObject(bg)) errors.push("background is required.");
  else {
    const extra = Object.keys(bg).filter((k) => !BACKGROUND_KEYS.includes(k));
    if (extra.length) errors.push(`Unknown background keys: ${extra.slice(0, 5).join(", ").slice(0, 80)}.`);
    const type = bg.type as BackgroundConfig["type"];
    // "ambient" is the glass theme's own light, so only a glass preset may name it.
    const types = ["none", "color", "gradient", "pattern", "image", ...(getPreset(preset).glass ? ["ambient"] : [])];
    if (!types.includes(type)) errors.push(`background.type must be one of ${types.join(", ")}.`);
    if (!inRange(bg.blur, 24)) errors.push("background.blur must be a whole number from 0 to 24.");
    if (!inRange(bg.dim, 80)) errors.push("background.dim must be a whole number from 0 to 80.");
    let value: string | undefined;
    if (type === "color") {
      value = normalizeHex(bg.value);
      if (!value) errors.push("background.value must be a hex colour.");
    } else if (type === "gradient" || type === "pattern") {
      const list: ReadonlyArray<{ id: string }> = type === "gradient" ? GRADIENTS : PATTERNS;
      if (list.some((i) => i.id === bg.value)) value = bg.value as string;
      else errors.push(`background.value is not a known ${type}.`);
    } else if (bg.value !== undefined) errors.push(`background.value is not used with type "${type}".`);
    background = { type, ...(value ? { value } : {}), blur: Number(bg.blur) || 0, dim: Number(bg.dim) || 0 };
  }

  if (raw.image !== undefined) {
    if (typeof raw.image !== "string" || !IMAGE.test(raw.image)) errors.push("image must be a PNG, JPEG or WebP data URL (no SVG or links).");
    else if (raw.image.length > MAX_IMAGE_CHARS) errors.push("image is larger than about 1.4 MB.");
    else if (background.type !== "image") errors.push('image is only allowed with background type "image".');
  } else if (background.type === "image") errors.push('background type "image" needs an image.');
  if (raw.createdAt !== undefined && (typeof raw.createdAt !== "string" || raw.createdAt.length > 40 || Number.isNaN(Date.parse(raw.createdAt)))) {
    errors.push("createdAt must be a date.");
  }

  if (errors.length) return { ok: false, errors, ...(unknownPreset ? { unknownPreset } : {}) };
  return {
    ok: true,
    theme: {
      format: THEME_FORMAT, version: THEME_FILE_VERSION, name: (raw.name as string).trim(), basePreset: preset,
      mode: raw.mode as ThemePreference, ...colors, background,
      ...(typeof raw.image === "string" ? { image: raw.image } : {}),
      ...(typeof raw.createdAt === "string" ? { createdAt: raw.createdAt } : {}),
    },
  };
}

/** The current configuration as a file. An uploaded image is included only when its data URL is passed. */
export function buildThemeFile(config: ThemeConfig, name: string, image?: string, createdAt = new Date().toISOString()): ThemeFile {
  const bg = config.background;
  const keepImage = bg.type === "image" && !!image;
  return {
    format: THEME_FORMAT, version: THEME_FILE_VERSION, name: name.trim().slice(0, 40) || "My theme", basePreset: config.preset, mode: config.mode,
    ...(config.primary ? { primary: config.primary } : {}),
    ...(config.secondary ? { secondary: config.secondary } : {}),
    background: bg.type === "image" && !keepImage ? { type: "none", blur: 0, dim: 0 } : { type: bg.type, ...(bg.value ? { value: bg.value } : {}), blur: bg.blur, dim: bg.dim },
    ...(keepImage ? { image } : {}),
    createdAt,
  };
}

export function toConfig(theme: ThemeFile): ThemeConfig {
  return {
    ...DEFAULT_CONFIG, mode: theme.mode, preset: theme.basePreset, background: theme.background,
    ...(theme.primary ? { primary: theme.primary } : {}),
    ...(theme.secondary ? { secondary: theme.secondary } : {}),
  };
}

export const themeFileName = (name: string) =>
  `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "theme"}.mantratheme.json`;

export const SAMPLE_THEME: ThemeFile = {
  format: THEME_FORMAT, version: THEME_FILE_VERSION, name: "Clinic teal", basePreset: "mint", mode: "light",
  primary: "#0f766e", secondary: "#134e4a", background: { type: "none", blur: 0, dim: 0 },
};

export function dataUrlToFile(dataUrl: string): File {
  const [head, data] = dataUrl.split(",", 2);
  const type = head.slice(5, head.indexOf(";"));
  const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
  return new File([bytes], "theme-background", { type });
}

/* ── Imported themes saved on this device ── */
export interface CustomTheme {
  id: string;
  /** The validated file without its image; the image is kept in IndexedDB. */
  theme: ThemeFile;
}

export const customImageKey = (id: string) => `custom:${id}`;
type StorageLike = Pick<Storage, "getItem" | "setItem">;
const storageOrNull = (s?: StorageLike | null) => s ?? (typeof window !== "undefined" ? window.localStorage : null);

export function loadCustomThemes(storage?: StorageLike | null): CustomTheme[] {
  try {
    const list = JSON.parse(storageOrNull(storage)?.getItem(CUSTOM_KEY) ?? "[]");
    if (!Array.isArray(list)) return [];
    return list.slice(0, MAX_CUSTOM).flatMap((item) => {
      if (!isObject(item) || typeof item.id !== "string" || !/^[a-z0-9-]{1,40}$/.test(item.id) || !isObject(item.theme)) return [];
      // Saved image themes carry no image, so validate them as if they had a placeholder.
      const isImage = (item.theme.background as { type?: string } | undefined)?.type === "image";
      const parsed = parseThemeFile(JSON.stringify(isImage ? { ...item.theme, image: "data:image/png;base64,AA==" } : item.theme));
      if (!parsed.ok) return [];
      const { image: _image, ...theme } = parsed.theme;
      return [{ id: item.id, theme }];
    });
  } catch {
    return [];
  }
}

export function storeCustomThemes(list: CustomTheme[], storage?: StorageLike | null): void {
  try { storageOrNull(storage)?.setItem(CUSTOM_KEY, JSON.stringify(list)); }
  catch { throw new Error("This browser would not store the theme."); }
}

export function addCustomTheme(list: CustomTheme[], file: ThemeFile, id = `t-${Date.now().toString(36)}`): { list: CustomTheme[]; added: CustomTheme } {
  if (list.length >= MAX_CUSTOM) throw new Error(`You can keep up to ${MAX_CUSTOM} imported themes. Delete one first.`);
  const { image: _image, ...theme } = file;
  const added = { id, theme };
  return { list: [...list, added], added };
}
