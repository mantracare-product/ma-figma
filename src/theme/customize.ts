/**
 * User primary/secondary colours: derives the token overrides for a preset and mode. Only tokens that
 * actually change are returned (they are set inline on <html>, over the preset's stylesheet block).
 */
import { buildTokens, allTokenNames, variantNames, type Mode, type TokenMap } from "./tokens";
import { getPreset, effectiveMode } from "./presets";
import { contrastHex, ensureContrast } from "./color";

export function buildOverrides(presetId: string, requested: Mode, custom: { primary?: string; secondary?: string }): TokenMap {
  if (!custom.primary && !custom.secondary) return {};
  const preset = getPreset(presetId);
  const mode = effectiveMode(preset, requested);
  const base = buildTokens(preset, mode);
  const next = buildTokens(preset, mode, custom);
  const known = new Set(allTokenNames());
  const out: TokenMap = {};
  for (const name of known) if (next[name] !== undefined && next[name] !== base[name]) out[name] = next[name];
  // Classic light gives variants their own literal values; point them at the recoloured base.
  for (const [variant, baseName] of variantNames()) if (out[baseName] !== undefined) out[variant] = `var(--${baseName})`;
  // A custom secondary also recolours a preset's sidebar panel, darkened enough for its light text.
  if (custom.secondary && preset.modes[mode]?.sidebarScope) out["sidebar-custom"] = ensureContrast(custom.secondary, "#ffffff", 7);
  return out;
}

/** True when the picked colour cannot be used as text on this preset's surface and was adjusted. */
export function adjustedForReadability(presetId: string, requested: Mode, hex: string): boolean {
  const preset = getPreset(presetId);
  const surface = buildTokens(preset, effectiveMode(preset, requested)).surface;
  return contrastHex(hex, surface) < 4.5;
}

export const PRIMARY_SWATCHES = ["#1456f0", "#0b64cf", "#047a5a", "#0f766e", "#b5470b", "#be123c", "#7c3aed", "#4f46e5"];
export const SECONDARY_SWATCHES = ["#1e293b", "#0d2620", "#2b2119", "#1e3a5f", "#3b0764", "#4a0d1f", "#134e4a", "#374151"];
