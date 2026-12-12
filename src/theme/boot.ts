/**
 * The pre-paint cache: what the inline script in index.html replays before React loads (preset,
 * custom colour overrides and background variables for both modes). Derived data only.
 */
import { buildTokens, type Mode, type TokenMap } from "./tokens";
import { getPreset, effectiveMode, presetModes } from "./presets";
import { buildOverrides } from "./customize";
import { backgroundCss, effectiveScrim } from "./background";
import type { ThemeConfig } from "./config";

export const BOOT_KEY = "mantraassist-theme-boot";

export interface ModeBoot {
  vars: TokenMap;
  /** Background type for <html data-bg>, or null. */
  bg: string | null;
  canvas: string;
}

export interface BootCache {
  v: 2;
  preset: string;
  /** Set when the preset has a single mode (Midnight). */
  only: Mode | null;
  /** Glass chrome belongs to the preset (Crystal). */
  glass: boolean;
  light: ModeBoot;
  dark: ModeBoot;
}

export function modeBoot(config: ThemeConfig, requested: Mode): ModeBoot {
  const preset = getPreset(config.preset);
  const mode = effectiveMode(preset, requested);
  const tokens = { ...buildTokens(preset, mode, config) };
  if (preset.id === "classic" && mode === "light") tokens.canvas = "#fafafa";
  const vars: TokenMap = buildOverrides(preset.id, mode, config);
  const bg = config.background;
  let type: string | null = null;
  const css = backgroundCss(bg);
  if (bg.type === "image" || css) {
    type = bg.type;
    if (css) vars["--app-bg"] = css;
    vars["--app-scrim"] = String(effectiveScrim(bg, tokens));
    vars["--app-blur"] = `${bg.blur}px`;
  }
  // Token names are stored without the leading "--"; normalise to real property names.
  const named = Object.fromEntries(Object.entries(vars).map(([k, v]) => [k.startsWith("--") ? k : `--${k}`, v]));
  return { vars: named, bg: type, canvas: tokens.canvas };
}

export function buildBootCache(config: ThemeConfig): BootCache {
  const preset = getPreset(config.preset);
  const modes = presetModes(preset);
  return {
    v: 2,
    preset: preset.id,
    only: modes.length === 1 ? modes[0] : null,
    glass: !!preset.glass,
    light: modeBoot(config, "light"),
    dark: modeBoot(config, "dark"),
  };
}
