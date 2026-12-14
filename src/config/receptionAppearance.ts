/**
 * Kiosk appearance: the data model, the theme registry and the contrast maths.
 *
 * Applies to the /reception kiosk only, never to the MantraAssist app theme.
 * Imported by the browser and by the server validation route, so keep it free of
 * browser-only and Vite-only code.
 *
 * To add a theme: add its id to THEME_IDS and an entry to THEMES. The contrast
 * test covers it automatically. Pictures are listed in receptionBackgrounds.ts.
 */

import { DEFAULT_AVATAR_ID, findAvatar } from './avatars.js';
import { findBackground, type Tone } from './receptionBackgrounds.js';

export const THEME_IDS = ['clinical-blue', 'glass', 'light-minimal', 'dark-elegant', 'warm-care', 'executive'] as const;
export type ThemeId = (typeof THEME_IDS)[number];

export interface KioskAppearance {
  avatarId: string;
  themeId: ThemeId;
  /** A library id or `kiosk-image:<id>`. Left out for the theme's own picture. */
  backgroundId?: string;
  /** Brightness of an uploaded picture; library pictures carry their own. */
  backgroundTone?: Tone;
  blur?: number;
  dim?: number;
  accentColor?: string;
  glass?: { blur: number; opacity: number };
}

/** What a terminal shows until someone customises it. */
export const BUILT_IN_APPEARANCE: KioskAppearance = { avatarId: DEFAULT_AVATAR_ID, themeId: 'clinical-blue' };

/** Panel and text colours for one brightness of background. */
export interface Palette {
  panel: string;
  alpha: number;
  text: string;
  border: string;
  accent: string;
}

export interface Theme {
  label: string;
  description: string;
  /** Default picture. Clinical Blue has none, so that it stays as it always was. */
  backgroundId?: string;
  /** Used over light and over dark pictures. Some themes use one for both. */
  light: Palette;
  dark: Palette;
  radius: number;
  tileRadius: number;
  pillRadius: number;
  shadow: string;
  blur: number;
  font?: string;
}

const WHITE_PANEL: Palette = { panel: '#ffffff', alpha: 0.96, text: '#111827', border: '#d1d5db', accent: '#1d4ed8' };
const GOLD: Palette = { panel: '#141417', alpha: 0.92, text: '#f8f5ec', border: 'rgba(212,175,55,0.55)', accent: '#d4af37' };
const TEAL: Palette = { panel: '#ffffff', alpha: 0.9, text: '#134e4a', border: '#99f6e4', accent: '#0f766e' };
const NAVY: Palette = { panel: '#0e1a33', alpha: 0.92, text: '#f4ead5', border: 'rgba(217,192,140,0.55)', accent: '#d9c08c' };

export const THEMES: Record<ThemeId, Theme> = {
  // With no picture chosen, no variables are applied and the page is untouched.
  'clinical-blue': {
    label: 'Clinical Blue', description: 'The current MantraCare look',
    light: { panel: '#ffffff', alpha: 0.85, text: '#0f2747', border: 'rgba(20,86,240,0.25)', accent: '#1456f0' },
    dark: { panel: '#14213a', alpha: 0.65, text: '#ffffff', border: 'rgba(255,255,255,0.22)', accent: '#1456f0' },
    radius: 16, tileRadius: 16, pillRadius: 999, shadow: '0 8px 24px rgba(0,0,0,0.2)', blur: 24,
  },
  glass: {
    label: 'Glassmorphism', description: 'Frosted panels with soft highlights', backgroundId: 'blue-corridor',
    light: { panel: '#ffffff', alpha: 0.45, text: '#0f172a', border: 'rgba(255,255,255,0.85)', accent: '#1d4ed8' },
    dark: { panel: '#0f172a', alpha: 0.4, text: '#ffffff', border: 'rgba(255,255,255,0.35)', accent: '#ffffff' },
    radius: 22, tileRadius: 22, pillRadius: 999,
    shadow: '0 10px 32px rgba(15,23,42,0.18), inset 0 1px 0 rgba(255,255,255,0.5)', blur: 18,
  },
  'light-minimal': {
    label: 'Light Minimal', description: 'Crisp white, quiet lines', backgroundId: 'frosted-office',
    light: WHITE_PANEL, dark: WHITE_PANEL,
    radius: 12, tileRadius: 14, pillRadius: 999, shadow: '0 2px 12px rgba(15,23,42,0.08)', blur: 0,
  },
  'dark-elegant': {
    label: 'Dark Elegant', description: 'Near black with gold', backgroundId: 'charcoal-gold',
    light: GOLD, dark: GOLD,
    radius: 10, tileRadius: 12, pillRadius: 10, shadow: '0 10px 30px rgba(0,0,0,0.45)', blur: 8,
  },
  'warm-care': {
    label: 'Warm Care', description: 'Soft teal, rounded and friendly', backgroundId: 'reception-lobby',
    light: TEAL, dark: TEAL,
    radius: 28, tileRadius: 28, pillRadius: 999, shadow: '0 8px 24px rgba(15,118,110,0.18)', blur: 10,
  },
  executive: {
    label: 'Executive', description: 'Deep navy, champagne and serif type', backgroundId: 'navy-lounge',
    light: NAVY, dark: NAVY,
    radius: 6, tileRadius: 8, pillRadius: 6, shadow: '0 12px 32px rgba(8,15,35,0.4)', blur: 6,
    font: 'Georgia, "Times New Roman", serif',
  },
};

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
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Strict check used when saving: clamps numbers, drops unknown fields, rejects bad values. */
export function validateAppearance(input: unknown): Validation {
  const fail = (error: string): Validation => ({ ok: false, error });
  if (!isRecord(input)) return fail('appearance must be an object');
  const { avatarId, themeId, backgroundId, backgroundTone, blur, dim, accentColor, glass } = input;
  if (!findAvatar(avatarId)) return fail('Unknown avatar');
  if (!isTheme(themeId)) return fail('Unknown theme');
  const value: KioskAppearance = { avatarId: avatarId as string, themeId };
  if (backgroundId !== undefined) {
    if (!isUpload(backgroundId) && !findBackground(backgroundId)) return fail('Unknown background');
    value.backgroundId = backgroundId as string;
    if (isUpload(backgroundId)) {
      if (backgroundTone !== 'light' && backgroundTone !== 'dark') return fail('backgroundTone must be light or dark');
      value.backgroundTone = backgroundTone;
    }
  }
  for (const [name, raw, max] of [['blur', blur, 20], ['dim', dim, 0.7]] as const) {
    if (raw === undefined) continue;
    if (!isNumber(raw)) return fail(`${name} must be a number`);
    value[name] = clamp(raw, 0, max);
  }
  if (accentColor !== undefined) {
    if (!isHex(accentColor)) return fail('Accent colour must be a colour like #1456f0');
    value.accentColor = accentColor.toLowerCase();
  }
  if (glass !== undefined) {
    if (!isRecord(glass) || !isNumber(glass.blur) || !isNumber(glass.opacity)) return fail('glass needs blur and opacity');
    value.glass = { blur: clamp(glass.blur, 0, 40), opacity: clamp(glass.opacity, 0.05, 0.9) };
  }
  return { ok: true, value };
}

/**
 * Lenient read of whatever was saved. Anything missing, unknown or from the old
 * format (no theme, gradient or solid backgrounds, "clinic-default" avatar)
 * falls back field by field to the built-in default, so nothing breaks on load.
 */
export function normalizeAppearance(input: unknown): KioskAppearance {
  if (!isRecord(input)) return { ...BUILT_IN_APPEARANCE };
  // The old format kept an uploaded picture under `background`.
  const old = isRecord(input.background) && input.background.type === 'image' ? input.background : null;
  const backgroundId = input.backgroundId ?? old?.imageUrl;
  const candidate: Record<string, unknown> = {
    avatarId: findAvatar(input.avatarId) ? input.avatarId : BUILT_IN_APPEARANCE.avatarId,
    themeId: isTheme(input.themeId) ? input.themeId : BUILT_IN_APPEARANCE.themeId,
  };
  if (isUpload(backgroundId) || findBackground(backgroundId)) {
    candidate.backgroundId = backgroundId;
    candidate.backgroundTone = input.backgroundTone === 'light' ? 'light' : 'dark';
  }
  const blur = input.blur ?? old?.blur;
  const dim = input.dim ?? old?.dim;
  if (isNumber(blur)) candidate.blur = blur;
  if (isNumber(dim)) candidate.dim = dim;
  if (isHex(input.accentColor)) candidate.accentColor = input.accentColor;
  if (isRecord(input.glass) && isNumber(input.glass.blur) && isNumber(input.glass.opacity)) candidate.glass = input.glass;
  const result = validateAppearance(candidate);
  return result.ok ? result.value : { ...BUILT_IN_APPEARANCE };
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
  /** A library picture, or null when there is only an upload or the colour. */
  src: string | null;
  /** An uploaded picture kept with the settings. */
  imageRef: string | null;
  color: string;
  blur: number;
  dim: number;
  scrim: string;
}

export interface KioskLook {
  themeId: ThemeId;
  tone: Tone;
  /** True when the theme's variables apply; false for the untouched current look. */
  styled: boolean;
  vars: Record<string, string>;
  backdrop: KioskBackdropLook | null;
  accent: boolean;
  /** What readability was computed against, for tests. */
  check: { text: Rgb; panels: Rgb[] };
}

/**
 * What can show through a blurred panel over a picture of each brightness. Text
 * only ever sits on panels and chips, so these bound its background.
 */
const UNDER: Record<Tone, readonly string[]> = { light: ['#404040', '#ffffff'], dark: ['#000000', '#c0c0c0'] };
const SCRIM: Record<Tone, { rgb: Rgb; alpha: number }> = {
  light: { rgb: WHITE, alpha: 0.08 },
  dark: { rgb: BLACK, alpha: 0.2 },
};

const rgba = (rgb: Rgb, alpha: number) => `rgba(${rgb.map(Math.round).join(',')},${alpha})`;

/** Everything the kiosk needs to draw an appearance. */
export function kioskLook(appearance: KioskAppearance): KioskLook {
  const theme = THEMES[appearance.themeId];
  const id = appearance.backgroundId ?? theme.backgroundId;
  const library = findBackground(id);
  const upload = id && IMAGE_REF.test(id) ? id : null;
  const styled = appearance.themeId !== 'clinical-blue' || Boolean(library || upload);
  const tone: Tone = library?.tone ?? (upload ? appearance.backgroundTone ?? 'dark' : 'dark');
  const palette = theme[tone];
  const accent = appearance.accentColor ?? palette.accent;

  const vars: Record<string, string> = {};
  if (appearance.accentColor || styled) {
    vars['--rx-accent'] = accent;
    vars['--rx-on-accent'] = textOn(accent);
  }
  if (!styled) {
    return {
      themeId: appearance.themeId, tone, styled, vars, backdrop: null,
      accent: Boolean(appearance.accentColor), check: { text: WHITE, panels: [] },
    };
  }

  const dim = appearance.dim ?? 0;
  const scrim = SCRIM[tone];
  const under = UNDER[tone].map((color) => mix(scrim.rgb, mix(BLACK, toRgb(color), dim), scrim.alpha));
  const text = toRgb(palette.text);
  const panel = toRgb(palette.panel);
  const glass = appearance.themeId === 'glass' ? appearance.glass : undefined;
  // Panel opacity is raised as far as needed for the text to reach WCAG AA.
  const alpha = raise(glass?.opacity ?? palette.alpha, (a) =>
    under.every((u) => contrast(text, mix(panel, u, a)) >= MIN_CONTRAST)
  );

  Object.assign(vars, {
    '--rx-text': palette.text,
    '--rx-panel': rgba(panel, alpha),
    // Captions and labels lie over the avatar or the picture: nearly solid.
    '--rx-chip': rgba(panel, Math.max(alpha, 0.9)),
    '--rx-border': palette.border,
    '--rx-shadow': theme.shadow,
    '--rx-blur': `${glass?.blur ?? theme.blur}px`,
    '--rx-radius': `${theme.radius}px`,
    '--rx-tile-radius': `${theme.tileRadius}px`,
    '--rx-pill-radius': `${theme.pillRadius}px`,
    ...(theme.font ? { '--rx-font': theme.font } : {}),
  });

  return {
    themeId: appearance.themeId,
    tone,
    styled,
    vars,
    backdrop: {
      src: library?.src ?? null,
      imageRef: upload,
      color: library?.color ?? (tone === 'light' ? '#e5e7eb' : '#111827'),
      blur: appearance.blur ?? 0,
      dim,
      scrim: rgba(scrim.rgb, scrim.alpha),
    },
    accent: true,
    check: { text, panels: under.map((u) => mix(panel, u, alpha)) },
  };
}
