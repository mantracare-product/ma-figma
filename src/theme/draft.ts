/**
 * Draft theme logic for the Appearance marketplace: a theme is edited and previewed without touching
 * the live app, then applied as a whole. Pure, so it can be tested without a DOM.
 */
import { DEFAULT_CONFIG, type ThemeConfig } from "./config";
import { getPreset, effectiveMode, presetModes } from "./presets";
import { buildTokens, sidebarTokens, type Mode } from "./tokens";
import { backgroundCss, effectiveScrim } from "./background";

/** Switches preset, dropping custom colours. Glass themes start on their ambient light; leaving one takes that light away. */
export function withPreset(config: ThemeConfig, id: string): ThemeConfig {
  const next = getPreset(id);
  const bg = config.background;
  let background = bg;
  if (next.glass && (bg.type === "none" || bg.type === "ambient")) background = { ...bg, type: "ambient", value: undefined, glass: true };
  else if (!next.glass && bg.type === "ambient") background = { ...bg, type: "none", value: undefined, glass: false };
  return { ...config, preset: next.id, primary: undefined, secondary: undefined, background };
}

/** The mode a single-mode preset is locked to, or null when the user can choose. */
export function lockedMode(presetId: string): Mode | null {
  const modes = presetModes(getPreset(presetId));
  return modes.length === 1 ? modes[0] : null;
}

/** A draft for previewing `presetId`: the saved theme as is, or that preset with its own defaults. */
export function startDraft(config: ThemeConfig, presetId: string): ThemeConfig {
  if (getPreset(presetId).id === getPreset(config.preset).id) return config;
  return withPreset(config, presetId);
}

export function isCustomized(config: ThemeConfig): boolean {
  const base = withPreset({ ...DEFAULT_CONFIG, mode: config.mode }, config.preset).background;
  const bg = config.background;
  return !!config.primary || !!config.secondary || bg.type !== base.type || bg.value !== base.value || bg.glass !== base.glass;
}

const cssVars = (tokens: Record<string, string>) => Object.fromEntries(Object.entries(tokens).map(([k, v]) => [`--${k}`, v]));

export interface PreviewTheme {
  mode: Mode;
  /** CSS variables for the preview wrapper. */
  vars: Record<string, string>;
  /** Variables for header and rail, when the preset gives its chrome its own colours. */
  chrome?: Record<string, string>;
  background: string | null;
  scrim: number;
  ai: { background: string; color: string };
  glass: boolean;
}

/** Everything a scoped preview needs, resolved with the same token builder as the live app. */
export function previewTheme(draft: ThemeConfig, systemDark: boolean, imageUrl?: string | null): PreviewTheme {
  const preset = getPreset(draft.preset);
  const mode = effectiveMode(preset, draft.mode === "system" ? (systemDark ? "dark" : "light") : draft.mode);
  const tokens = buildTokens(preset, mode, draft);
  const panel = sidebarTokens(preset, mode);
  const bg = draft.background;
  const background = bg.type === "image"
    ? (imageUrl ? `url("${imageUrl}") center / cover no-repeat` : null)
    : backgroundCss(bg);

  let ai = { background: "var(--primary)", color: "var(--primary-foreground)" };
  if (preset.id === "classic") ai = { background: "var(--emphasis)", color: "var(--fg-on-emphasis)" };
  else if (preset.id === "volt") ai = { background: "var(--sidebar-item-active-bg)", color: "var(--sidebar-item-active-fg)" };
  else if (preset.id === "indigo" && mode === "light") ai = { background: "white", color: "var(--sidebar-bg)" };

  return {
    mode,
    vars: cssVars(tokens),
    chrome: panel ? cssVars(panel) : undefined,
    background,
    scrim: background ? effectiveScrim(bg, tokens) : 0,
    ai,
    glass: !!preset.glass || (bg.glass && !!background),
  };
}
