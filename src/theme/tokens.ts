/**
 * Token architecture (see DESIGN.md §9 "Theming and tokens").
 *
 *  1. Primitives  - generated OKLCH scales per preset/mode: neutral, primary, secondary,
 *                   success, warning, danger, info and the categorical accents.
 *  2. Semantic    - what components use: canvas/surface/line/fg roles, tone steps
 *                   (`primary-600` for fills/borders, `primary-fg-600` for text), status sets.
 *  3. Component   - structure-neutral decoration a preset can restyle: sidebar, header, table header...
 *
 * Text and non-text roles are separate tokens on purpose: in dark mode the same Tailwind step needs a
 * dark tint as a background but a light tint as text. Classic-fidelity variants (`*-alt`, `*-alt2`)
 * only differ from their base token in the Classic light preset; everywhere else they alias it.
 */
import {
  SCALE_STEPS, ScaleStep, generateScale, hexToOklch, oklchToHex, mix, bestOn, ensureContrast, contrastHex, hexToRgb, parseColor, rgbToOklch, OKLCH,
} from "./color";
import classicLight from "./generated/classic-light.json";

export type Mode = "light" | "dark";
export type TokenMap = Record<string, string>;

export const SEMANTIC_TONES = ["primary", "success", "danger", "warning", "info"] as const;
export const ACCENT_TONES = [
  "accent-green", "accent-rose", "accent-orange", "accent-yellow", "accent-lime", "accent-teal", "accent-cyan",
  "accent-indigo", "accent-violet", "accent-purple", "accent-fuchsia", "accent-pink",
] as const;
export type ToneName = (typeof SEMANTIC_TONES)[number] | (typeof ACCENT_TONES)[number];

// Fixed hues (OKLCH, from the Tailwind families the app used) for the categorical accents.
const ACCENT_SEEDS: Record<(typeof ACCENT_TONES)[number], string> = {
  "accent-green": "#16a34a", "accent-rose": "#e11d48", "accent-orange": "#ea580c", "accent-yellow": "#ca8a04",
  "accent-lime": "#65a30d", "accent-teal": "#0d9488", "accent-cyan": "#0891b2", "accent-indigo": "#4f46e5",
  "accent-violet": "#7c3aed", "accent-purple": "#9333ea", "accent-fuchsia": "#c026d3", "accent-pink": "#db2777",
};

/** Neutral role tokens (non-tone). Order = rough elevation / emphasis order. */
export const NEUTRAL_ROLES = [
  "canvas", "surface", "surface-subtle", "surface-muted", "surface-strong", "surface-stronger",
  "neutral-solid-muted", "neutral-solid", "neutral-solid-strong",
  "emphasis-muted", "emphasis-soft", "emphasis", "emphasis-deep",
  "line-surface", "line-on-emphasis", "line-faint", "line-subtle", "line", "line-strong", "line-stronger", "line-max",
  "fg-on-emphasis", "fg-on-emphasis-soft", "fg-on-emphasis-muted",
  "fg-faint", "fg-subtle", "fg-muted", "fg-tertiary", "fg-secondary", "fg-soft", "fg", "fg-max",
  "fg-display", "fg-body", "scrim",
  "brand", "brand-fg", "brand-navy", "brand-navy-2", "fg-brand-navy", "fg-brand-navy-2",
] as const;
export type NeutralRole = (typeof NEUTRAL_ROLES)[number];

/** Semantic tokens from the spec (core layer). */
export const CORE_TOKENS = [
  "surface-raised", "surface-overlay", "border-subtle", "border", "border-strong",
  "fg-on-primary", "primary", "primary-hover", "primary-active", "primary-subtle-bg", "primary-subtle-fg",
  "secondary", "secondary-hover", "secondary-active", "secondary-subtle-bg", "secondary-subtle-fg", "fg-on-secondary",
  "link", "link-hover", "ring", "selection", "hover", "active", "placeholder",
  ...["success", "warning", "danger", "info"].flatMap((s) => [`${s}-fg`, `${s}-bg`, `${s}-border`, `${s}-solid`, `${s}-on-solid`]),
  "shadow-sm", "shadow-md", "shadow-lg",
  "chart-1", "chart-2", "chart-3", "chart-4", "chart-5", "chart-6", "chart-7", "chart-8", "chart-grid", "chart-axis",
] as const;

/** Component tokens: decoration a preset can restyle without touching structure. */
export const COMPONENT_TOKENS = [
  "sidebar-bg", "sidebar-fg", "sidebar-item-active-bg", "sidebar-item-active-fg", "sidebar-item-hover-bg",
  "header-bg", "table-header-from", "table-header-to", "table-header-fg", "table-header-icon", "table-header-border", "table-header-strong", "table-header-navy",
  "series-1", "series-2", "series-3", "series-4", "series-5", "series-6", "series-7", "series-8", "series-9",
  "table-row-hover", "table-row-selected", "card-bg", "input-bg", "input-border", "control-border",
  "badge-bg", "badge-fg", "badge-border", "glass-bg", "glass-border",
  "glass-bg-strong", "glass-border-highlight", "glass-inset-highlight", "glass-blur", "glass-saturate", "glass-noise-opacity",
  "glass-shadow", "glass-ambient-1", "glass-ambient-2", "surface-spotlight", "surface-spotlight-fg",
  "kpi-tile-1", "kpi-tile-2", "kpi-tile-3", "kpi-tile-4", "kpi-tile-fg", "primary-border",
  "panel-feature-bg", "panel-feature-fg", "chip-accent-bg", "chip-accent-fg", "gradient-accent",
] as const;

/** Variables the existing (shadcn + legacy palette) utilities read: kept so nothing breaks. */
export const COMPAT_TOKENS = [
  "background", "foreground", "card", "card-foreground", "popover", "popover-foreground",
  "primary-foreground", "secondary-foreground", "muted", "muted-foreground", "accent", "accent-foreground",
  "destructive", "destructive-foreground", "destructive-hover", "input", "input-background", "switch-background",
  "sidebar", "sidebar-foreground", "sidebar-primary", "sidebar-primary-foreground", "sidebar-accent",
  "sidebar-accent-foreground", "sidebar-border", "sidebar-ring",
  "text-primary", "text-secondary", "text-muted", "text-subtle", "text-ultra-muted", "text-inverse",
  "surface-hover", "success-bg", "error", "error-bg", "warning-bg",
  "bg-app", "bg-surface", "bg-surface-alt", "border-default", "accent-primary",
] as const;

export const STEPS = SCALE_STEPS;

/** Every token name referenced by components (tone steps + variants come from the generated registry). */
export const REGISTRY: Record<string, string> = classicLight as Record<string, string>;

/** Variant name -> base name, e.g. "fg-muted-alt2" -> "fg-muted". */
export function variantBase(name: string): string | null {
  const m = name.match(/^(.*)-alt\d*$/);
  return m ? m[1] : null;
}

// ─────────────────────────── preset inputs ───────────────────────────
export interface ModeSpec {
  /** Neutral anchors; anything omitted is derived from the anchors. */
  neutrals: Partial<Record<NeutralRole, string>> & {
    canvas: string; surface: string; "surface-subtle": string; "surface-muted": string; "surface-strong": string;
    "line-subtle": string; line: string; "line-strong": string;
    fg: string; "fg-muted": string; "fg-subtle": string; emphasis: string;
  };
  seeds: { primary: string; secondary: string; success: string; warning: string; danger: string; info: string };
  /** Chroma multiplier for categorical accents and status tints (desaturate in dark themes). */
  chroma?: number;
  /** Final overrides for any token (core, component or compat). */
  overrides?: TokenMap;
  /** "quiet" = GitHub-style table header (subtle surface + muted uppercase text); "navy" = Classic gradient. */
  tableHeader?: "quiet" | "navy" | "tinted";
  /** Sidebar active item: filled emphasis pill vs subtle primary tint. */
  navActive?: "emphasis" | "tint";
  /** Chart / series palette (8 colours). */
  chart?: string[];
  /** Like `overrides`, but dropped when the user picks their own primary colour. */
  primaryOverrides?: TokenMap;
  /** A separate (dark) token set scoped to the app sidebar. */
  sidebarScope?: ModeSpec;
}

export interface PresetDefinition {
  id: string;
  name: string;
  description: string;
  modes: Partial<Record<Mode, ModeSpec>>;
  /** Exact light values (Classic only): every token pinned to what the UI rendered before theming. */
  exactLight?: TokenMap;
  /** The primary seed is used verbatim as the action fill, with black or white ink (whichever reads). */
  solidPrimary?: boolean;
  /** Visual comfort: no generated colour of this preset exceeds this OKLCH chroma. */
  maxChroma?: number;
  /** `sidebarScope` covers the rail and logo block only; the header keeps the page tokens. */
  railScope?: boolean;
  /** Frosted-glass material and the "Ambient" background. */
  glass?: boolean;
}

// ─────────────────────────── tone ramps ───────────────────────────
type Ramp = Record<ScaleStep, string>;

// Dark-mode targets (OKLCH lightness, chroma share of the seed chroma) per role.
const DARK_FILL_L: Record<ScaleStep, number> = { 50: 0.255, 100: 0.29, 200: 0.35, 300: 0.43, 400: 0.55, 500: 0.62, 600: 0.57, 700: 0.51, 800: 0.32, 900: 0.28, 950: 0.24 };
const DARK_FILL_C: Record<ScaleStep, number> = { 50: 0.22, 100: 0.3, 200: 0.42, 300: 0.55, 400: 0.8, 500: 0.95, 600: 1, 700: 0.95, 800: 0.5, 900: 0.42, 950: 0.36 };
const DARK_TEXT_L: Record<ScaleStep, number> = { 50: 0.97, 100: 0.95, 200: 0.92, 300: 0.7, 400: 0.74, 500: 0.77, 600: 0.79, 700: 0.82, 800: 0.86, 900: 0.9, 950: 0.93 };
const DARK_TEXT_C: Record<ScaleStep, number> = { 50: 0.1, 100: 0.18, 200: 0.3, 300: 0.75, 400: 0.75, 500: 0.72, 600: 0.68, 700: 0.6, 800: 0.5, 900: 0.38, 950: 0.28 };

function seedChroma(seed: OKLCH) {
  return Math.max(seed.c, 0.02);
}

function darkRamp(seedHex: string, L: Record<ScaleStep, number>, C: Record<ScaleStep, number>, chroma = 1): Ramp {
  const seed = hexToOklch(seedHex);
  const sc = Math.min(seedChroma(seed), 0.24) * chroma;
  const r = {} as Ramp;
  for (const s of STEPS) r[s] = oklchToHex({ l: L[s], c: sc * C[s], h: seed.h });
  return r;
}

function lightRamp(seedHex: string, chroma = 1): Ramp {
  const { scale } = generateScale(seedHex);
  if (chroma === 1) return scale;
  const r = {} as Ramp;
  for (const s of STEPS) { const c = hexToOklch(scale[s]); r[s] = oklchToHex({ ...c, c: c.c * chroma }); }
  return r;
}

export interface ToneRamps { fill: Ramp; text: Ramp }

/** Fill/border ramp and text ramp for one tone in one mode. Text steps >= 500 are made readable on `surface`. */
export function toneRamps(seedHex: string, mode: Mode, surface: string, chroma = 1): ToneRamps {
  if (mode === "light") {
    const fill = lightRamp(seedHex, chroma);
    const text = { ...fill };
    for (const s of [500, 600, 700, 800, 900, 950] as ScaleStep[]) text[s] = ensureContrast(fill[s], surface, s === 500 ? 3.2 : 4.5);
    return { fill, text };
  }
  const fill = darkRamp(seedHex, DARK_FILL_L, DARK_FILL_C, chroma);
  const text = darkRamp(seedHex, DARK_TEXT_L, DARK_TEXT_C, chroma);
  for (const s of [400, 500, 600, 700, 800, 900, 950] as ScaleStep[]) text[s] = ensureContrast(text[s], surface, 4.5);
  return { fill, text };
}

// ─────────────────────────── derivation ───────────────────────────
function deriveNeutrals(spec: ModeSpec, mode: Mode): Record<NeutralRole, string> {
  const n = spec.neutrals;
  const dark = mode === "dark";
  const fgSecondary = n["fg-secondary"] ?? mix(n.fg, n["fg-muted"], 0.42);
  const d: Record<NeutralRole, string> = {
    canvas: n.canvas,
    surface: n.surface,
    "surface-subtle": n["surface-subtle"],
    "surface-muted": n["surface-muted"],
    "surface-strong": n["surface-strong"],
    "surface-stronger": n["surface-stronger"] ?? mix(n["surface-strong"], n["fg-subtle"], 0.25),
    "neutral-solid-muted": n["neutral-solid-muted"] ?? mix(n["fg-subtle"], n.surface, 0.15),
    "neutral-solid": n["neutral-solid"] ?? n["fg-subtle"],
    "neutral-solid-strong": n["neutral-solid-strong"] ?? n["fg-muted"],
    "emphasis-muted": n["emphasis-muted"] ?? mix(n.emphasis, dark ? "#ffffff" : n["fg-muted"], dark ? 0.16 : 0.35),
    "emphasis-soft": n["emphasis-soft"] ?? mix(n.emphasis, dark ? "#ffffff" : n["fg-muted"], dark ? 0.08 : 0.18),
    emphasis: n.emphasis,
    "emphasis-deep": n["emphasis-deep"] ?? mix(n.emphasis, "#000000", 0.25),
    "line-surface": n["line-surface"] ?? n.surface,
    "line-on-emphasis": n["line-on-emphasis"] ?? "#ffffff",
    "line-faint": n["line-faint"] ?? mix(n["line-subtle"], n.surface, 0.5),
    "line-subtle": n["line-subtle"],
    line: n.line,
    "line-strong": n["line-strong"],
    "line-stronger": n["line-stronger"] ?? mix(n["line-strong"], n["fg-subtle"], 0.45),
    "line-max": n["line-max"] ?? mix(n["line-strong"], n["fg-muted"], 0.7),
    "fg-on-emphasis": n["fg-on-emphasis"] ?? bestOn(n.emphasis, ["#ffffff", n.surface]),
    "fg-on-emphasis-soft": n["fg-on-emphasis-soft"] ?? mix(bestOn(n.emphasis, ["#ffffff", n.surface]), n.emphasis, 0.08),
    "fg-on-emphasis-muted": n["fg-on-emphasis-muted"] ?? mix(bestOn(n.emphasis, ["#ffffff", n.surface]), n.emphasis, 0.22),
    "fg-faint": n["fg-faint"] ?? mix(n["fg-subtle"], n.surface, 0.3),
    "fg-subtle": n["fg-subtle"],
    "fg-muted": n["fg-muted"],
    "fg-tertiary": n["fg-tertiary"] ?? mix(fgSecondary, n["fg-muted"], 0.5),
    "fg-secondary": fgSecondary,
    "fg-soft": n["fg-soft"] ?? mix(n.fg, fgSecondary, 0.45),
    fg: n.fg,
    "fg-max": n["fg-max"] ?? mix(n.fg, dark ? "#ffffff" : "#000000", 0.35),
    "fg-display": n["fg-display"] ?? n.fg,
    "fg-body": n["fg-body"] ?? fgSecondary,
    scrim: n.scrim ?? "#000000",
    brand: n.brand ?? spec.seeds.primary,
    "brand-fg": n["brand-fg"] ?? spec.seeds.primary,
    "brand-navy": n["brand-navy"] ?? n.emphasis,
    "brand-navy-2": n["brand-navy-2"] ?? mix(n.emphasis, n["fg-muted"], 0.3),
    "fg-brand-navy": n["fg-brand-navy"] ?? n.fg,
    "fg-brand-navy-2": n["fg-brand-navy-2"] ?? fgSecondary,
  };
  return d;
}

const CHART_LIGHT = ["#2563eb", "#e69f00", "#009e73", "#cc79a7", "#56b4e9", "#d55e00", "#7c3aed", "#0f766e"];
const CHART_DARK = ["#60a5fa", "#f0b429", "#34d399", "#f9a8d4", "#7dd3fc", "#fb923c", "#a78bfa", "#2dd4bf"];

/**
 * Builds the full token map for a preset in a mode. `custom` overrides the primary/secondary seeds
 * (user colours); everything derived from them follows.
 */
/** Lightness (OKLCH) of each dark surface level above the canvas. */
export const DARK_LEVELS = { "surface-subtle": 0.035, surface: 0.07, "surface-muted": 0.105, "surface-overlay": 0.125, "surface-strong": 0.16, "surface-stronger": 0.205 } as const;
const edge = (alpha: number) => `rgb(255 255 255 / ${alpha})`;

/**
 * Dark themes separate sections by surface elevation, not by outlines: each level is a clear step
 * lighter in the preset's own hue, borders are faint translucent hairlines, and text is re-checked
 * against the lightest surface it can sit on.
 */
function darkLadder(n: Record<NeutralRole, string>): Partial<Record<NeutralRole, string>> & { overlay: string } {
  const canvas = hexToOklch(n.canvas);
  const tint = hexToOklch(n.surface);
  const levels = Object.fromEntries(Object.entries(DARK_LEVELS).map(([name, step]) => [name, oklchToHex({ l: canvas.l + step, c: tint.c, h: tint.h })])) as Record<keyof typeof DARK_LEVELS, string>;
  const readable = (color: string) => ensureContrast(color, levels["surface-strong"], 4.5);
  const { "surface-overlay": _overlay, ...neutral } = levels;
  return {
    ...neutral,
    overlay: levels["surface-overlay"],
    "line-surface": levels.surface,
    "line-faint": edge(0.04), "line-subtle": edge(0.05), line: edge(0.065), "line-strong": edge(0.11), "line-stronger": edge(0.16), "line-max": edge(0.22),
    "fg-secondary": readable(n["fg-secondary"]), "fg-tertiary": readable(n["fg-tertiary"]), "fg-muted": readable(n["fg-muted"]), "fg-subtle": readable(n["fg-subtle"]),
  };
}

export function buildTokens(preset: PresetDefinition, mode: Mode, custom?: { primary?: string; secondary?: string }, elevate = mode === "dark"): TokenMap {
  const spec = preset.modes[mode] ?? preset.modes.light ?? preset.modes.dark!;
  const dark = mode === "dark";
  const seeds = { ...spec.seeds, ...(custom?.primary ? { primary: custom.primary } : {}), ...(custom?.secondary ? { secondary: custom.secondary } : {}) };
  const neutralSpec: ModeSpec = custom?.primary || custom?.secondary
    ? { ...spec, seeds, neutrals: { ...spec.neutrals, ...(custom?.primary ? { brand: undefined, "brand-fg": undefined } : {}), ...(custom?.secondary ? { "brand-navy": undefined, "brand-navy-2": undefined } : {}) } as ModeSpec["neutrals"] }
    : { ...spec, seeds };
  const n = deriveNeutrals(neutralSpec, mode);
  const ladder = elevate ? darkLadder(n) : null;
  if (ladder) { const { overlay: _o, ...levels } = ladder; Object.assign(n, levels); }
  if (custom?.secondary) {
    // The secondary colour drives the navy "focal" family: active nav pill, dark CTAs, table header.
    n["brand-navy"] = custom.secondary;
    n["brand-navy-2"] = dark ? mix(custom.secondary, "#ffffff", 0.12) : mix(custom.secondary, "#ffffff", 0.18);
  }
  if (custom?.primary) {
    n.brand = custom.primary;
    n["brand-fg"] = ensureContrast(custom.primary, n.surface, 4.5);
  }
  const t: TokenMap = { ...n };
  const chroma = spec.chroma ?? 1;

  const ramps: Partial<Record<ToneName, ToneRamps>> = {};
  for (const tone of SEMANTIC_TONES) ramps[tone] = toneRamps(seeds[tone], mode, n.surface, tone === "primary" ? 1 : chroma);
  for (const tone of ACCENT_TONES) ramps[tone] = toneRamps(ACCENT_SEEDS[tone], mode, n.surface, chroma);
  for (const [tone, r] of Object.entries(ramps)) {
    for (const s of STEPS) { t[`${tone}-${s}`] = r!.fill[s]; t[`${tone}-fg-${s}`] = r!.text[s]; }
  }
  const P = ramps.primary!;
  const primary = dark ? ensureContrast(P.fill[500], n.surface, 3) : seeds.primary;
  const onPrimary = bestOn(primary);
  // If neither white nor near-black reaches 4.5:1 on the picked colour, darken/lighten the fill until one does.
  const primaryFill = contrastHex(onPrimary, primary) >= 4.5 ? primary : ensureContrast(primary, onPrimary, 4.5);
  t.primary = primaryFill;
  t["fg-on-primary"] = bestOn(primaryFill);
  t["primary-hover"] = dark ? mix(primaryFill, "#ffffff", 0.12) : mix(primaryFill, "#000000", 0.14);
  t["primary-active"] = dark ? mix(primaryFill, "#ffffff", 0.2) : mix(primaryFill, "#000000", 0.24);
  t["primary-subtle-bg"] = P.fill[50];
  t["primary-subtle-fg"] = ensureContrast(P.text[700], P.fill[50], 4.5);
  t.link = ensureContrast(P.text[600], n.surface, 4.5);
  t["link-hover"] = ensureContrast(P.text[700], n.surface, 4.5);
  t.ring = ensureContrast(dark ? P.text[400] : P.fill[500], n.surface, 3);
  t.selection = dark ? mix(n.surface, primaryFill, 0.32) : P.fill[100];

  const S = toneRamps(seeds.secondary, mode, n.surface, 1);
  t.secondary = custom?.secondary ? n["brand-navy"] : seeds.secondary;
  t["fg-on-secondary"] = bestOn(t.secondary);
  t["secondary-hover"] = mix(t.secondary, dark ? "#ffffff" : "#000000", 0.12);
  t["secondary-active"] = mix(t.secondary, dark ? "#ffffff" : "#000000", 0.2);
  t["secondary-subtle-bg"] = S.fill[50];
  t["secondary-subtle-fg"] = ensureContrast(S.text[700], S.fill[50], 4.5);

  for (const [status, tone] of [["success", "success"], ["warning", "warning"], ["danger", "danger"], ["info", "info"]] as const) {
    const r = ramps[tone]!;
    t[`${status}-bg`] = r.fill[50];
    t[`${status}-fg`] = ensureContrast(r.text[700], r.fill[50], 4.6);
    t[`${status}-border`] = r.fill[200];
    const solid = dark ? r.fill[500] : r.fill[600];
    t[`${status}-solid`] = solid;
    t[`${status}-on-solid`] = bestOn(solid);
  }

  t["surface-raised"] = dark ? mix(n.surface, "#ffffff", 0.035) : n.surface;
  t["surface-overlay"] = dark ? mix(n.surface, "#ffffff", 0.06) : n.surface;
  t["border-subtle"] = n["line-subtle"];
  t.border = n.line;
  t["border-strong"] = n["line-strong"];
  t.hover = dark ? mix(n.surface, "#ffffff", 0.055) : n["surface-muted"];
  t.active = dark ? mix(n.surface, "#ffffff", 0.09) : n["surface-strong"];
  t.placeholder = n["fg-subtle"];
  t["shadow-sm"] = dark ? `0 0 0 1px ${n["line-subtle"]}, inset 0 1px 0 rgb(255 255 255 / 0.03)` : "0 1px 2px 0 rgb(15 23 42 / 0.05)";
  t["shadow-md"] = dark ? `0 0 0 1px ${n.line}, inset 0 1px 0 rgb(255 255 255 / 0.04), 0 4px 12px rgb(0 0 0 / 0.35)` : "0 4px 12px -2px rgb(15 23 42 / 0.08), 0 2px 4px -2px rgb(15 23 42 / 0.05)";
  t["shadow-lg"] = dark ? `0 0 0 1px ${n.line}, inset 0 1px 0 rgb(255 255 255 / 0.05), 0 16px 40px rgb(0 0 0 / 0.5)` : "0 16px 40px -8px rgb(15 23 42 / 0.16), 0 4px 12px -4px rgb(15 23 42 / 0.08)";

  const chart = spec.chart ?? (dark ? CHART_DARK : CHART_LIGHT);
  chart.forEach((c, i) => (t[`chart-${i + 1}`] = c));
  if (!spec.chart) t["chart-1"] = dark ? t.link : primaryFill;
  t["chart-grid"] = n.line;
  t["chart-axis"] = n["fg-muted"];

  // Component tokens
  const headerStyle = spec.tableHeader ?? "quiet";
  t["sidebar-bg"] = n.surface;
  t["sidebar-fg"] = n["fg-secondary"];
  t["sidebar-item-hover-bg"] = t.hover;
  if ((spec.navActive ?? "tint") === "emphasis") {
    t["sidebar-item-active-bg"] = n["brand-navy"];
    t["sidebar-item-active-fg"] = bestOn(n["brand-navy"], ["#ffffff", n.fg]);
  } else {
    t["sidebar-item-active-bg"] = dark ? mix(n.surface, primaryFill, 0.22) : P.fill[50];
    t["sidebar-item-active-fg"] = ensureContrast(dark ? P.text[800] : P.text[700], t["sidebar-item-active-bg"], 4.5);
  }
  t["header-bg"] = n.surface;
  if (headerStyle === "navy") {
    t["table-header-from"] = n["brand-navy"]; t["table-header-to"] = n["brand-navy-2"];
    t["table-header-fg"] = bestOn(n["brand-navy"], ["#ffffff", n.fg]);
    t["table-header-border"] = n["brand-navy"];
  } else if (headerStyle === "tinted") {
    t["table-header-from"] = t["table-header-to"] = dark ? mix(n.surface, primaryFill, 0.1) : P.fill[50];
    t["table-header-fg"] = ensureContrast(dark ? P.text[800] : P.text[800], t["table-header-from"], 4.5);
    t["table-header-border"] = n.line;
  } else {
    t["table-header-from"] = t["table-header-to"] = n["surface-subtle"];
    t["table-header-fg"] = ensureContrast(n["fg-muted"], n["surface-subtle"], 4.5);
    t["table-header-border"] = n.line;
  }
  t["table-header-icon"] = t["table-header-fg"];
  t["table-header-strong"] = t["table-header-navy"] = t["table-header-from"];
  for (let i = 1; i <= 9; i++) t[`series-${i}`] = t[`chart-${((i - 1) % 8) + 1}`];
  t["table-row-hover"] = t.hover;
  t["table-row-selected"] = t.selection;
  t["card-bg"] = n.surface;
  t["input-bg"] = n.surface;
  t["input-border"] = n.line;
  // Boundary that identifies a form control: 3:1 (WCAG 1.4.11). Hairline dividers stay decorative.
  t["control-border"] = ensureContrast(n["line-strong"], n.surface, 3);
  t["badge-bg"] = n["surface-muted"];
  t["badge-fg"] = n["fg-secondary"];
  t["badge-border"] = n.line;
  t["glass-bg"] = dark ? "rgb(255 255 255 / 0.04)" : "rgb(255 255 255 / 0.6)";
  t["glass-border"] = dark ? "rgb(255 255 255 / 0.08)" : "rgb(226 232 240 / 0.7)";

  // Material tokens. Opaque equivalents unless a preset overrides them, so other presets cost nothing.
  Object.assign(t, {
    "glass-bg": n.surface, "glass-bg-strong": n.surface, "glass-border": n.line, "glass-border-highlight": n.line,
    "glass-inset-highlight": "transparent", "glass-blur": "0px", "glass-saturate": "100%", "glass-noise-opacity": "0",
    "glass-shadow": t["shadow-md"], "glass-ambient-1": "transparent", "glass-ambient-2": "transparent",
    "surface-spotlight": n["surface-muted"], "surface-spotlight-fg": n.fg,
    "kpi-tile-1": n["surface-muted"], "kpi-tile-2": n["surface-muted"], "kpi-tile-3": n["surface-muted"], "kpi-tile-4": n["surface-muted"],
    "kpi-tile-fg": n.fg, "primary-border": primaryFill,
    // Feature panels default to the preset's own focal colour; pills to its subtle primary tint.
    "panel-feature-bg": n["brand-navy"], "panel-feature-fg": bestOn(n["brand-navy"]),
    "chip-accent-bg": t["primary-subtle-bg"], "chip-accent-fg": t["primary-subtle-fg"],
    "gradient-accent": `linear-gradient(90deg, ${t["chart-1"]}, ${t["chart-2"]})`,
  });

  // Compat (shadcn + legacy palette names), derived from the semantic layer.
  Object.assign(t, {
    background: n.canvas, foreground: n.fg, card: n.surface, "card-foreground": n.fg,
    popover: t["surface-overlay"], "popover-foreground": n.fg,
    "primary-foreground": t["fg-on-primary"], "secondary-foreground": t["fg-on-secondary"],
    muted: n["surface-muted"], "muted-foreground": n["fg-muted"],
    accent: primaryFill, "accent-foreground": t["fg-on-primary"],
    destructive: t["danger-solid"], "destructive-foreground": t["danger-on-solid"], "destructive-hover": mix(t["danger-solid"], "#000000", 0.12),
    input: n.line, "input-background": n.surface, "switch-background": n["surface-strong"],
    sidebar: t["sidebar-bg"], "sidebar-foreground": n.fg, "sidebar-primary": primaryFill, "sidebar-primary-foreground": t["fg-on-primary"],
    "sidebar-accent": t["sidebar-item-active-bg"], "sidebar-accent-foreground": t["sidebar-item-active-fg"],
    "sidebar-border": n.line, "sidebar-ring": t.ring,
    "text-primary": n.fg, "text-secondary": n["fg-secondary"], "text-muted": n["fg-muted"], "text-subtle": n["fg-subtle"],
    "text-ultra-muted": n["fg-subtle"], "text-inverse": n["fg-on-emphasis"],
    "surface-hover": t.hover, "success-bg": t["success-bg"], error: t["danger-solid"], "error-bg": t["danger-bg"], "warning-bg": t["warning-bg"],
    "bg-app": n.canvas, "bg-surface": n.surface, "bg-surface-alt": n["surface-muted"], "border-default": n.line, "accent-primary": primaryFill,
  });
  t.success = t["success-solid"]; t.warning = t["warning-solid"];

  if (ladder) darkComponents(t, n, ladder.overlay, ramps, primaryFill, spec.tableHeader ?? "quiet");
  if (preset.solidPrimary) applySolidPrimary(t, custom?.primary ?? spec.seeds.primary, n.surface, dark);
  for (const [name, value] of Object.entries(spec.overrides ?? {})) {
    if (custom?.secondary && /secondary/.test(name)) continue;
    t[name] = value;
  }
  if (!custom?.primary) Object.assign(t, spec.primaryOverrides ?? {});
  if (preset.solidPrimary) {
    t.popover = t["surface-overlay"];
    t.sidebar = t["sidebar-bg"];
  }
  if (preset.maxChroma) capChroma(t, preset.maxChroma, custom);
  return t;
}

/** Desaturates anything above the cap. Colours derived from a user's own pick are left as chosen. */
function capChroma(t: TokenMap, max: number, custom?: { primary?: string; secondary?: string }) {
  for (const [name, value] of Object.entries(t)) {
    if (custom?.primary && /primary|brand|accent|link|ring|selection|table-row-selected|sidebar-item-active|chart-1$|series-1$/.test(name)) continue;
    if (custom?.secondary && /secondary|brand-navy|sidebar-item-active|table-header/.test(name)) continue;
    const c = parseColor(value);
    if (!c) continue;
    const lch = rgbToOklch(c.rgb);
    if (lch.c <= max) continue;
    const hex = oklchToHex({ ...lch, c: max - 0.002 });
    t[name] = c.alpha < 1 ? `rgb(${hexToRgb(hex).map((v) => Math.round(v * 255)).join(" ")} / ${c.alpha})` : hex;
  }
}

/** Dark-mode component tokens built on the surface ladder: canvas < chrome < cards < nested < overlay. */
function darkComponents(t: TokenMap, n: Record<NeutralRole, string>, overlay: string, ramps: Partial<Record<ToneName, ToneRamps>>, primary: string, header: string) {
  const white = "#ffffff";
  const headerFill = header === "quiet" ? n["surface-muted"] : mix(n["surface-muted"], primary, 0.1);
  Object.assign(t, {
    "surface-raised": n["surface-muted"], "surface-overlay": overlay, popover: overlay,
    hover: mix(n.surface, white, 0.04), active: mix(n.surface, white, 0.08), "surface-hover": mix(n.surface, white, 0.04),
    "sidebar-bg": n["surface-subtle"], sidebar: n["surface-subtle"], "header-bg": n["surface-subtle"], "sidebar-item-hover-bg": mix(n["surface-subtle"], white, 0.05),
    "table-header-from": headerFill, "table-header-to": headerFill, "table-header-strong": headerFill, "table-header-navy": headerFill,
    "table-header-fg": ensureContrast(n["fg-secondary"], headerFill, 4.5), "table-header-icon": ensureContrast(n["fg-secondary"], headerFill, 4.5),
    "table-header-border": n["line-subtle"], "table-row-hover": mix(n.surface, white, 0.035), "table-row-selected": mix(n.surface, primary, 0.13),
    "control-border": ensureContrast(n["surface-stronger"], n["surface-strong"], 3),
    link: ensureContrast(t.link, n["surface-stronger"], 4.5), "link-hover": ensureContrast(t["link-hover"], n["surface-stronger"], 4.5),
    "brand-fg": ensureContrast(t["brand-fg"], n["surface-stronger"], 4.5),
    "glass-bg": n.surface, "glass-bg-strong": n.surface, "glass-border": n.line, "glass-border-highlight": n.line,
    "shadow-sm": "inset 0 1px 0 rgb(255 255 255 / 0.05), 0 1px 2px rgb(0 0 0 / 0.4)",
    "shadow-md": "inset 0 1px 0 rgb(255 255 255 / 0.05), 0 1px 2px rgb(0 0 0 / 0.4), 0 12px 32px rgb(0 0 0 / 0.28)",
    "shadow-lg": "inset 0 1px 0 rgb(255 255 255 / 0.06), 0 2px 6px rgb(0 0 0 / 0.45), 0 24px 64px rgb(0 0 0 / 0.55)",
  });
  t.input = t["input-border"] = t["control-border"];
  for (const status of ["success", "warning", "danger", "info"] as const) {
    const [r, g, b] = hexToRgb(ramps[status]!.fill[500]).map((v) => Math.round(v * 255));
    t[`${status}-border`] = `rgb(${r} ${g} ${b} / 0.28)`;
  }
  t["glass-shadow"] = t["shadow-md"];
}

/** Uses the seed itself as the action fill (white, lime, violet...), with whichever ink reads on it. */
function applySolidPrimary(t: TokenMap, seed: string, surface: string, dark: boolean) {
  let fill = dark ? ensureContrast(seed, surface, 3) : seed;
  if (contrastHex(bestOn(fill), fill) < 4.5) fill = ensureContrast(fill, bestOn(fill), 4.5);
  const ink = bestOn(fill);
  const hover = mix(fill, "#000000", 0.12);
  const active = mix(fill, "#000000", 0.2);
  Object.assign(t, {
    primary: fill, "fg-on-primary": ink, "primary-hover": hover, "primary-active": active,
    "primary-500": fill, "primary-600": fill, "primary-700": hover, brand: fill, "brand-fg": t.link,
    accent: fill, "accent-foreground": ink, "accent-primary": fill, "primary-foreground": ink,
    "sidebar-primary": fill, "sidebar-primary-foreground": ink,
    "primary-border": ensureContrast(fill, surface, 3),
  });
}

/** Tokens scoped to the app sidebar, for presets with a panel that differs from the page. */
export function sidebarTokens(preset: PresetDefinition, mode: Mode): TokenMap | null {
  const scope = preset.modes[mode]?.sidebarScope;
  return scope ? buildTokens({ ...preset, solidPrimary: false, glass: false, modes: { dark: scope } }, "dark", undefined, false) : null;
}

/** Token names that are written for every preset (variants excluded). */
export function allTokenNames(): string[] {
  const names = new Set<string>([...NEUTRAL_ROLES, ...CORE_TOKENS, ...COMPONENT_TOKENS, ...COMPAT_TOKENS, "success", "warning"]);
  // Tone steps: only the ones components actually use (the registry), to keep tokens.css small.
  for (const k of Object.keys(REGISTRY)) if (!variantBase(k)) names.add(k);
  return [...names];
}

/** Classic-fidelity variants: name -> base. */
export function variantNames(): Array<[string, string]> {
  return Object.keys(REGISTRY).map((k) => [k, variantBase(k)] as [string, string | null]).filter((x): x is [string, string] => !!x[1]);
}

/** Tokens that should be exposed as Tailwind colour utilities (excludes shadows / non-colours). */
export function isColorToken(name: string): boolean {
  return !/^(shadow-|gradient-|glass-(blur|saturate|noise-opacity|shadow)$)/.test(name);
}
