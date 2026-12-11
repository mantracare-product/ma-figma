import type { PresetDefinition, Mode } from "../tokens";
import { classic } from "./classic";
import { slate } from "./slate";
import { mint } from "./mint";
import { ember } from "./ember";
import { midnight } from "./midnight";

export const PRESETS: PresetDefinition[] = [classic, slate, mint, ember, midnight];
export const DEFAULT_PRESET_ID = "classic";

export function getPreset(id: string | undefined | null): PresetDefinition {
  return PRESETS.find((p) => p.id === id) ?? classic;
}

/** Modes a preset supports (Midnight is dark only). */
export function presetModes(p: PresetDefinition): Mode[] {
  return (["light", "dark"] as Mode[]).filter((m) => !!p.modes[m]);
}

/** The mode actually rendered for a preset: falls back when the preset lacks the requested mode. */
export function effectiveMode(p: PresetDefinition, requested: Mode): Mode {
  return p.modes[requested] ? requested : presetModes(p)[0];
}
