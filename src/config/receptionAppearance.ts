/**
 * Kiosk appearance: the data model, the theme registry and the contrast maths.
 *
 * Applies to the /reception kiosk only, never to the MantraAssist app theme.
 * Imported by the browser and by the server validation route, so keep it free of
 * browser-only and Vite-only code.
 *
 * To add a theme: add its id to THEME_IDS and an entry to THEMES. The contrast
 * test covers it automatically.
 */

import { findAvatar } from './avatars.js';

export const THEME_IDS = ['clinical-blue', 'glass', 'light-minimal', 'dark-elegant', 'warm-care', 'custom'] as const;
export type ThemeId = (typeof THEME_IDS)[number];

export interface KioskBackground {
  type: 'gradient' | 'solid' | 'image';
  gradientId?: string;
  color?: string;
  /** `kiosk-image:<id>`, a picture kept alongside the reception settings. */
  imageUrl?: string;
  blur?: number;
  dim?: number;
}

export interface KioskAppearance {
  /** Left out to use the clinic default avatar. */
  avatarId?: string;
  themeId: ThemeId;
  /** Left out to use the theme's own background. */
  background?: KioskBackground;
  accentColor?: string;
  glass?: { blur: number; opacity: number };
}

export interface Gradient {
  id: string;
  label: string;
  stops: readonly [string, string, string];
}

export const GRADIENTS: readonly Gradient[] = [
  { id: 'midnight', label: 'Midnight', stops: ['#121820', '#1b2634', '#253545'] },
  { id: 'aurora', label: 'Aurora', stops: ['#3730a3', '#6d28d9', '#0f766e'] },
  { id: 'ocean', label: 'Ocean', stops: ['#0c4a6e', '#155e75', '#0e7490'] },
  { id: 'twilight', label: 'Twilight', stops: ['#7c2d12', '#9d174d', '#4c1d95'] },
  { id: 'charcoal', label: 'Charcoal', stops: ['#0a0a0b', '#121215', '#1c1c22'] },
  { id: 'mist', label: 'Mist', stops: ['#ffffff', '#f1f5f9', '#e2e8f0'] },
  { id: 'mint', label: 'Mint', stops: ['#ecfdf5', '#ccfbf1', '#d1fae5'] },
  { id: 'peach', label: 'Peach', stops: ['#fff7ed', '#ffe4e6', '#fef3c7'] },
  { id: 'sky', label: 'Sky', stops: ['#e0f2fe', '#bae6fd', '#f0f9ff'] },
];

export interface Theme {
  label: string;
  description: string;
  tone: 'dark' | 'light';
  gradientId: string;
  text: string;
  textMuted: string;
  panel: string;
  panelAlpha: number;
  border: string;
  accent: string;
  /** Corner radius of cards, action tiles and pill controls, in px. */
  radius: number;
  tileRadius: number;
  pillRadius: number;
  shadow: string;
  blur: number;
}

export const THEMES: Record<ThemeId, Theme> = {
  // The current look. No variables are applied for it, these values only feed
  // the previews and the scrim when an admin picks a different background.
  'clinical-blue': {
    label: 'Clinical Blue', description: 'The current look', tone: 'dark', gradientId: 'midnight',
    text: '#ffffff', textMuted: '#e2e8f0', panel: '#ffffff', panelAlpha: 0.1,
    border: 'rgba(255,255,255,0.2)', accent: '#1456f0', radius: 16, tileRadius: 16, pillRadius: 999,
    shadow: '0 8px 24px rgba(0,0,0,0.25)', blur: 24,
  },
  glass: {
    label: 'Glassmorphism', description: 'Frosted panels over colour', tone: 'dark', gradientId: 'aurora',
    text: '#ffffff', textMuted: '#f1f5f9', panel: '#ffffff', panelAlpha: 0.14,
    border: 'rgba(255,255,255,0.45)', accent: '#ffffff', radius: 22, tileRadius: 22, pillRadius: 999,
    shadow: '0 10px 32px rgba(15,23,42,0.25), inset 0 1px 0 rgba(255,255,255,0.35)', blur: 18,
  },
  'light-minimal': {
    label: 'Light Minimal', description: 'White and soft grey', tone: 'light', gradientId: 'mist',
    text: '#111827', textMuted: '#374151', panel: '#ffffff', panelAlpha: 0.95,
    border: '#d1d5db', accent: '#1d4ed8', radius: 12, tileRadius: 14, pillRadius: 999,
    shadow: '0 2px 10px rgba(15,23,42,0.08)', blur: 0,
  },
  'dark-elegant': {
    label: 'Dark Elegant', description: 'Near black with gold', tone: 'dark', gradientId: 'charcoal',
    text: '#f8f5ec', textMuted: '#d9d4c5', panel: '#17171b', panelAlpha: 0.9,
    border: 'rgba(212,175,55,0.5)', accent: '#d4af37', radius: 10, tileRadius: 12, pillRadius: 10,
    shadow: '0 10px 30px rgba(0,0,0,0.5)', blur: 8,
  },
  'warm-care': {
    label: 'Warm Care', description: 'Soft teal, rounded and friendly', tone: 'light', gradientId: 'mint',
    text: '#134e4a', textMuted: '#115e59', panel: '#ffffff', panelAlpha: 0.85,
    border: '#99f6e4', accent: '#0f766e', radius: 28, tileRadius: 28, pillRadius: 999,
    shadow: '0 8px 24px rgba(15,118,110,0.18)', blur: 10,
  },
  custom: {
    label: 'Custom', description: 'Your accent and background', tone: 'dark', gradientId: 'ocean',
    text: '#ffffff', textMuted: '#e2e8f0', panel: '#ffffff', panelAlpha: 0.14,
    border: 'rgba(255,255,255,0.3)', accent: '#0ea5e9', radius: 18, tileRadius: 18, pillRadius: 999,
    shadow: '0 8px 24px rgba(0,0,0,0.2)', blur: 16,
  },
};

export const DEFAULT_GLASS = { blur: 18, opacity: 0.14 };
export const IMAGE_REF = /^kiosk-image:[A-Za-z0-9_-]{1,64}$/;
const HEX = /^#[0-9a-fA-F]{6}$/;

export type Validation = { ok: true; value: KioskAppearance } | { ok: false; error: string };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

class Invalid extends Error {}

function fail(message: string): never {
  throw new Invalid(message);
}

function hex(value: unknown, name: string): string {
  if (typeof value !== 'string' || !HEX.test(value)) fail(`${name} must be a colour like #1456f0`);
  return (value as string).toLowerCase();
}

function clamp(value: unknown, min: number, max: number, name: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) fail(`${name} must be a number`);
  return Math.min(max, Math.max(min, value as number));
}

function background(input: unknown): KioskBackground {
  if (!isRecord(input)) fail('background must be an object');
  const source = input as Record<string, unknown>;
  switch (source.type) {
    case 'gradient': {
      if (!GRADIENTS.some((g) => g.id === source.gradientId)) fail('Unknown gradient');
      return { type: 'gradient', gradientId: source.gradientId as string };
    }
    case 'solid':
      return { type: 'solid', color: hex(source.color, 'Background colour') };
    case 'image': {
      if (typeof source.imageUrl !== 'string' || !IMAGE_REF.test(source.imageUrl)) fail('Unknown background image');
      return {
        type: 'image',
        imageUrl: source.imageUrl as string,
        blur: clamp(source.blur ?? 0, 0, 20, 'blur'),
        dim: clamp(source.dim ?? 0, 0, 0.7, 'dim'),
      };
    }
    default:
      return fail('Unknown background type');
  }
}

/** Checks an appearance, clamping numbers and dropping unknown fields. */
export function validateAppearance(input: unknown): Validation {
  try {
    if (!isRecord(input)) fail('appearance must be an object');
    const source = input as Record<string, unknown>;
    if (!THEME_IDS.includes(source.themeId as ThemeId)) fail('Unknown theme');
    const value: KioskAppearance = { themeId: source.themeId as ThemeId };
    if (source.avatarId !== undefined) {
      if (!findAvatar(source.avatarId)) fail('Unknown avatar');
      value.avatarId = source.avatarId as string;
    }
    if (source.background !== undefined) value.background = background(source.background);
    if (source.accentColor !== undefined) value.accentColor = hex(source.accentColor, 'Accent colour');
    if (source.glass !== undefined) {
      if (!isRecord(source.glass)) fail('glass must be an object');
      const glass = source.glass as Record<string, unknown>;
      value.glass = {
        blur: clamp(glass.blur, 0, 40, 'Glass blur'),
        opacity: clamp(glass.opacity, 0.05, 0.9, 'Glass opacity'),
      };
    }
    return { ok: true, value };
  } catch (error) {
    if (error instanceof Invalid) return { ok: false, error: error.message };
    throw error;
  }
}

interface AppearanceSource {
  terminals?: readonly { id: string; appearance?: unknown }[];
  defaultAppearance?: unknown;
}

function usable(input: unknown): KioskAppearance | null {
  const result = validateAppearance(input);
  return result.ok ? result.value : null;
}

/** Terminal override, then the clinic default, then null for the current look. */
export function resolveAppearance(config: AppearanceSource, terminalId: string | null): KioskAppearance | null {
  const fallback = usable(config.defaultAppearance);
  const own = usable(config.terminals?.find((t) => t.id === terminalId)?.appearance);
  if (!own) return fallback;
  return own.avatarId || !fallback?.avatarId ? own : { ...own, avatarId: fallback.avatarId };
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

export interface KioskLook {
  themeId: ThemeId;
  tone: 'dark' | 'light';
  /** CSS variables for the kiosk root. Empty for the untouched current look. */
  vars: Record<string, string>;
  /** Null keeps the background built into the page. */
  backdrop: { css: string | null; imageRef: string | null; blur: number; dim: number; scrim: string } | null;
  accent: boolean;
  /** The colours readability was computed against, for tests and previews. */
  check: { text: Rgb; surfaces: Rgb[]; panels: Rgb[] };
}

/**
 * Everything the kiosk needs to draw an appearance. A scrim is added to the
 * background, and panel opacity raised, until the weakest text colour reaches
 * WCAG AA on the worst part of the background.
 */
export function kioskLook(appearance: KioskAppearance | null): KioskLook {
  const themeId = appearance?.themeId ?? 'clinical-blue';
  const base = THEMES[themeId];
  const chosen = appearance?.background;
  const themed = themeId !== 'clinical-blue';

  const gradient =
    GRADIENTS.find((g) => g.id === (chosen?.type === 'gradient' ? chosen.gradientId : base.gradientId)) ?? GRADIENTS[0];
  const dim = chosen?.type === 'image' ? chosen.dim ?? 0 : 0;
  // A photo can be anything from black to white, so it is judged on both.
  const stops: Rgb[] =
    chosen?.type === 'image'
      ? [mix(BLACK, WHITE, dim), BLACK]
      : (chosen?.type === 'solid' ? [chosen.color!] : [...gradient.stops]).map(toRgb);

  // The custom theme follows its background: dark text on light, and the reverse.
  let theme = base;
  if (themeId === 'custom') {
    const average = stops.reduce((sum, stop) => sum + luminance(stop), 0) / stops.length;
    if (average > 0.3) {
      theme = { ...base, tone: 'light', text: '#111827', textMuted: '#1f2937', panel: '#ffffff', panelAlpha: 0.7,
        border: 'rgba(15,23,42,0.18)' };
    }
  }

  const text = toRgb(theme.textMuted);
  const overlay = theme.tone === 'dark' ? BLACK : WHITE;
  const panel = toRgb(theme.panel);
  const requestedAlpha = themeId === 'glass' ? (appearance?.glass ?? DEFAULT_GLASS).opacity : theme.panelAlpha;
  const blur = themeId === 'glass' ? (appearance?.glass ?? DEFAULT_GLASS).blur : theme.blur;
  // A light tint on dark tone (or dark on light) lowers contrast as it thickens,
  // so cap it; an opaque-enough panel of the opposite tone only helps.
  const tints = contrast(text, panel) < MIN_CONTRAST;
  const panelAlpha = tints ? Math.min(requestedAlpha, 0.25) : requestedAlpha;

  const needsBackdrop = themed || chosen !== undefined;
  const scrimAlpha = needsBackdrop
    ? raise(0, (alpha) =>
        stops.every((stop) => {
          const under = mix(overlay, stop, alpha);
          return (
            contrast(text, under) >= MIN_CONTRAST &&
            (!tints || contrast(text, mix(panel, under, panelAlpha)) >= MIN_CONTRAST)
          );
        })
      )
    : 0;
  const surfaces = stops.map((stop) => mix(overlay, stop, scrimAlpha));
  const finalAlpha = tints
    ? panelAlpha
    : raise(panelAlpha, (alpha) => surfaces.every((s) => contrast(text, mix(panel, s, alpha)) >= MIN_CONTRAST));

  const accent = appearance?.accentColor ?? theme.accent;
  const rgba = (rgb: Rgb, alpha: number) => `rgba(${rgb.map(Math.round).join(',')},${alpha})`;

  const vars: Record<string, string> = {};
  if (appearance?.accentColor || themed) {
    vars['--rx-accent'] = accent;
    vars['--rx-on-accent'] = textOn(accent);
  }
  if (themed) {
    Object.assign(vars, {
      '--rx-text': theme.text,
      '--rx-muted': theme.textMuted,
      '--rx-panel': rgba(panel, finalAlpha),
      '--rx-border': theme.border,
      '--rx-shadow': theme.shadow,
      '--rx-blur': `${blur}px`,
      '--rx-radius': `${theme.radius}px`,
      '--rx-tile-radius': `${theme.tileRadius}px`,
      '--rx-pill-radius': `${theme.pillRadius}px`,
    });
  }

  // Chips and captions sit on top of the avatar, whatever it is wearing.
  if (needsBackdrop) {
    vars['--rx-chip'] = theme.tone === 'dark' ? 'rgba(17,24,39,0.82)' : 'rgba(255,255,255,0.94)';
  }

  return {
    themeId,
    tone: theme.tone,
    vars,
    backdrop: needsBackdrop
      ? {
          css:
            chosen?.type === 'image'
              ? null
              : chosen?.type === 'solid'
                ? chosen.color!
                : `linear-gradient(135deg, ${gradient.stops.join(', ')})`,
          imageRef: chosen?.type === 'image' ? chosen.imageUrl! : null,
          blur: chosen?.type === 'image' ? chosen.blur ?? 0 : 0,
          dim,
          scrim: rgba(overlay, scrimAlpha),
        }
      : null,
    accent: Boolean(appearance?.accentColor) || themed,
    check: { text, surfaces, panels: surfaces.map((s) => mix(panel, s, finalAlpha)) },
  };
}
