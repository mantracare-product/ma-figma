/**
 * Kiosk appearance: the data model, the theme registry and the contrast maths.
 *
 * Applies to the /reception kiosk only, never to the MantraAssist app theme.
 * Imported by the browser and by the server validation route, so keep it free of
 * browser-only and Vite-only code.
 *
 * A theme is a panel style, an accent and a default picture. The picture and the
 * accent can then be changed on their own. To add a theme: add its id to
 * THEME_IDS and an entry to THEMES; the contrast test covers it automatically.
 */

import { DEFAULT_AVATAR_ID, findAvatar } from './avatars.js';
import { findBackground, type Tone } from './receptionBackgrounds.js';

export const THEME_IDS = ['clinical-blue', 'glass', 'dark-elegant', 'warm-care'] as const;
export type ThemeId = (typeof THEME_IDS)[number];

export interface KioskAppearance {
  avatarId: string;
  themeId: ThemeId;
  /** A library id or `kiosk-image:<id>`. */
  backgroundId: string;
  /** Brightness of an uploaded picture; library pictures carry their own. */
  backgroundTone?: Tone;
  blur?: number;
  dim?: number;
  accent: string;
}

export interface Theme {
  label: string;
  description: string;
  backgroundId: string;
  accent: string;
  panel: string;
  alpha: number;
  /** A white layer over the panel tint, for the frosted look. */
  sheen: number;
  text: string;
  border: string;
  radius: number;
  blur: number;
  shadow: string;
  /** Black laid over the picture, by how bright the picture is. */
  scrim: Record<Tone, number>;
}

export const THEMES: Record<ThemeId, Theme> = {
  'clinical-blue': {
    label: 'Clinical Blue', description: 'Deep navy panels', backgroundId: 'blue-corridor', accent: '#2b6cf6',
    panel: '#0c1424', alpha: 0.74, sheen: 0, text: '#ffffff', border: 'rgba(255,255,255,0.14)',
    radius: 22, blur: 10, shadow: '0 8px 24px rgba(8,15,30,0.22)',
    scrim: { light: 0, mid: 0, dark: 0 },
  },
  glass: {
    label: 'Glassmorphism', description: 'Frosted, soft highlights', backgroundId: 'marble-wall', accent: '#8ab4ff',
    // The tint under the sheen starts light and is raised until white text passes.
    panel: '#0f172a', alpha: 0.1, sheen: 0.2, text: '#ffffff', border: 'rgba(255,255,255,0.5)',
    radius: 28, blur: 18, shadow: '0 10px 32px rgba(15,23,42,0.2)',
    scrim: { light: 0.3, mid: 0.2, dark: 0 },
  },
  'dark-elegant': {
    label: 'Dark Elegant', description: 'Near black with gold', backgroundId: 'charcoal-gold', accent: '#d4b04a',
    panel: '#080808', alpha: 0.8, sheen: 0, text: '#f6efe0', border: 'rgba(212,176,74,0.38)',
    radius: 18, blur: 12, shadow: '0 10px 30px rgba(0,0,0,0.45)',
    scrim: { light: 0.18, mid: 0.18, dark: 0.18 },
  },
  'warm-care': {
    label: 'Warm Care', description: 'Soft and friendly', backgroundId: 'reception-lobby', accent: '#1f8f86',
    panel: '#ffffff', alpha: 0.88, sheen: 0, text: '#123b38', border: 'rgba(255,255,255,0.7)',
    radius: 28, blur: 8, shadow: '0 8px 24px rgba(18,59,56,0.16)',
    scrim: { light: 0, mid: 0, dark: 0 },
  },
};

const appearanceFor = (avatarId: string, themeId: ThemeId): KioskAppearance => ({
  avatarId,
  themeId,
  backgroundId: THEMES[themeId].backgroundId,
  accent: THEMES[themeId].accent,
});

/** What a terminal shows until someone customises it. */
export const BUILT_IN_APPEARANCE: KioskAppearance = appearanceFor(DEFAULT_AVATAR_ID, 'clinical-blue');

export const IMAGE_REF = /^kiosk-image:[A-Za-z0-9_-]{1,64}$/;
export const MAX_UPLOAD_BYTES = 3 * 1024 * 1024;
const HEX = /^#[0-9a-fA-F]{6}$/;

/** The image type the bytes really are, whatever the file is called. */
export function sniffImageType(bytes: Uint8Array): 'jpeg' | 'png' | 'webp' | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpeg';
  if (bytes[0] === 0x89 && ascii(1, 4) === 'PNG') return 'png';
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'webp';
  return null;
}

export type Validation = { ok: true; value: KioskAppearance } | { ok: false; error: string };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isTheme = (value: unknown): value is ThemeId => THEME_IDS.includes(value as ThemeId);
const isHex = (value: unknown): value is string => typeof value === 'string' && HEX.test(value);
const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const isUpload = (value: unknown): value is string => typeof value === 'string' && IMAGE_REF.test(value);
const isTone = (value: unknown): value is Tone => value === 'light' || value === 'mid' || value === 'dark';
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Strict check used when saving: clamps numbers, drops unknown fields, rejects bad values. */
export function validateAppearance(input: unknown): Validation {
  const fail = (error: string): Validation => ({ ok: false, error });
  if (!isRecord(input)) return fail('appearance must be an object');
  const { avatarId, themeId, backgroundId, backgroundTone, blur, dim, accent } = input;
  if (!findAvatar(avatarId)) return fail('Unknown avatar');
  if (!isTheme(themeId)) return fail('Unknown theme');
  if (!isUpload(backgroundId) && !findBackground(backgroundId)) return fail('Unknown background');
  if (!isHex(accent)) return fail('Accent colour must be a colour like #1456f0');
  const value: KioskAppearance = {
    avatarId: avatarId as string,
    themeId,
    backgroundId: backgroundId as string,
    accent: accent.toLowerCase(),
  };
  if (isUpload(backgroundId)) {
    if (!isTone(backgroundTone)) return fail('backgroundTone must be light, mid or dark');
    value.backgroundTone = backgroundTone;
  }
  for (const [name, raw, max] of [['blur', blur, 20], ['dim', dim, 0.7]] as const) {
    if (raw === undefined) continue;
    if (!isNumber(raw)) return fail(`${name} must be a number`);
    value[name] = clamp(raw, 0, max);
  }
  return { ok: true, value };
}

/**
 * Lenient read of whatever was saved. A removed theme becomes Clinical Blue; a
 * gradient, solid or unknown background becomes the theme's picture. Nothing
 * that was saved earlier can stop the kiosk from loading.
 */
export function normalizeAppearance(input: unknown): KioskAppearance {
  if (!isRecord(input)) return { ...BUILT_IN_APPEARANCE };
  const themeId = isTheme(input.themeId) ? input.themeId : 'clinical-blue';
  const value = appearanceFor(findAvatar(input.avatarId) ? (input.avatarId as string) : DEFAULT_AVATAR_ID, themeId);
  // Earlier formats: an uploaded picture under `background`, and `accentColor`.
  const old = isRecord(input.background) && input.background.type === 'image' ? input.background : null;
  const backgroundId = input.backgroundId ?? old?.imageUrl;
  if (isUpload(backgroundId)) {
    value.backgroundId = backgroundId;
    value.backgroundTone = isTone(input.backgroundTone) ? input.backgroundTone : 'mid';
  } else if (findBackground(backgroundId)) {
    value.backgroundId = backgroundId as string;
  }
  const blur = input.blur ?? old?.blur;
  const dim = input.dim ?? old?.dim;
  if (isNumber(blur) && blur > 0) value.blur = clamp(blur, 0, 20);
  if (isNumber(dim) && dim > 0) value.dim = clamp(dim, 0, 0.7);
  const accent = input.accent ?? input.accentColor;
  if (isHex(accent)) value.accent = accent.toLowerCase();
  return value;
}

export function resolveAppearance(
  config: { terminals?: readonly { id: string; appearance?: unknown }[] },
  terminalId: string | null
): KioskAppearance {
  return normalizeAppearance(config.terminals?.find((t) => t.id === terminalId)?.appearance);
}

// ---------------------------------------------------------------- contrast --

export type Rgb = [number, number, number];

export const toRgb = (color: string): Rgb => {
  const value = parseInt(color.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
};

export const mix = (top: Rgb, bottom: Rgb, alpha: number): Rgb =>
  [0, 1, 2].map((i) => top[i] * alpha + bottom[i] * (1 - alpha)) as Rgb;

export function luminance(rgb: Rgb): number {
  const [r, g, b] = rgb.map((channel) => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: Rgb, b: Rgb): number {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

const WHITE: Rgb = [255, 255, 255];
const BLACK: Rgb = [0, 0, 0];
/** WCAG AA for normal text. */
export const MIN_CONTRAST = 4.5;

export const textOn = (color: string): string =>
  contrast(toRgb(color), WHITE) >= contrast(toRgb(color), toRgb('#111111')) ? '#ffffff' : '#111111';

/** Lowest alpha from `from` upwards at which every surface passes. */
function raise(from: number, passes: (alpha: number) => boolean): number {
  let alpha = from;
  while (alpha < 1 && !passes(alpha)) alpha = Math.min(1, alpha + 0.01);
  return Math.round(alpha * 100) / 100;
}

export interface KioskBackdropLook {
  /** A library picture, or null when the picture is an upload. */
  src: string | null;
  imageRef: string | null;
  color: string;
  blur: number;
  dim: number;
  scrim: string;
}

export interface KioskLook {
  themeId: ThemeId;
  tone: Tone;
  vars: Record<string, string>;
  backdrop: KioskBackdropLook;
  /** What readability was computed against, for tests. */
  check: { text: Rgb; panels: Rgb[] };
}

/**
 * What can show through a blurred panel over a picture of each brightness. The
 * caption also lies over the avatar, so its chip is judged on black and white.
 */
const UNDER: Record<Tone, readonly string[]> = {
  light: ['#404040', '#ffffff'],
  mid: ['#202020', '#e0e0e0'],
  dark: ['#000000', '#a0a0a0'],
};
const FULL_RANGE = ['#000000', '#ffffff'];

const rgba = (rgb: Rgb, alpha: number) => `rgba(${rgb.map(Math.round).join(',')},${alpha})`;

/** Everything the kiosk needs to draw an appearance. */
export function kioskLook(appearance: KioskAppearance): KioskLook {
  const theme = THEMES[appearance.themeId];
  const library = findBackground(appearance.backgroundId);
  const upload = isUpload(appearance.backgroundId) ? appearance.backgroundId : null;
  const tone: Tone = library?.tone ?? appearance.backgroundTone ?? 'mid';
  const dim = appearance.dim ?? 0;
  const scrim = theme.scrim[tone];

  const text = toRgb(theme.text);
  const panel = toRgb(theme.panel);
  const composite = (under: Rgb, alpha: number) => mix(WHITE, mix(panel, under, alpha), theme.sheen);
  const behind = (colors: readonly string[]) =>
    colors.map((color) => mix(BLACK, mix(BLACK, toRgb(color), dim), scrim));
  // Panel opacity is raised only as far as the text needs to reach WCAG AA.
  const opacity = (colors: readonly string[]) =>
    raise(theme.alpha, (a) => behind(colors).every((u) => contrast(text, composite(u, a)) >= MIN_CONTRAST));
  const paint = (alpha: number) =>
    theme.sheen
      ? `linear-gradient(rgba(255,255,255,${theme.sheen}), rgba(255,255,255,${theme.sheen})), ${rgba(panel, alpha)}`
      : rgba(panel, alpha);

  const panelAlpha = opacity(UNDER[tone]);
  const chipAlpha = opacity(FULL_RANGE);

  return {
    themeId: appearance.themeId,
    tone,
    vars: {
      '--rx-accent': appearance.accent,
      '--rx-on-accent': textOn(appearance.accent),
      '--rx-text': theme.text,
      '--rx-panel': paint(panelAlpha),
      '--rx-chip': paint(chipAlpha),
      '--rx-border': theme.border,
      '--rx-shadow': theme.shadow,
      '--rx-blur': `${theme.blur}px`,
      '--rx-radius': `${theme.radius}px`,
    },
    backdrop: {
      src: library?.src ?? null,
      imageRef: upload,
      color: library?.color ?? (tone === 'dark' ? '#111827' : tone === 'mid' ? '#8a94a3' : '#e5e7eb'),
      blur: appearance.blur ?? 0,
      dim,
      scrim: rgba(BLACK, scrim),
    },
    check: {
      text,
      panels: [
        ...behind(UNDER[tone]).map((u) => composite(u, panelAlpha)),
        ...behind(FULL_RANGE).map((u) => composite(u, chipAlpha)),
      ],
    },
  };
}
