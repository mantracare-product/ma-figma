import { type ThemeConfig } from "./config";
import { getPreset } from "./presets";

/** Switches preset, dropping custom colours. Glass themes start on their ambient light; leaving one takes that light away. */
export function withPreset(config: ThemeConfig, id: string): ThemeConfig {
  const next = getPreset(id);
  const bg = config.background;
  let background = bg;
  if (next.glass && (bg.type === "none" || bg.type === "ambient")) background = { ...bg, type: "ambient", value: undefined, glass: true };
  else if (!next.glass && bg.type === "ambient") background = { ...bg, type: "none", value: undefined, glass: false };
  return { ...config, preset: next.id, primary: undefined, secondary: undefined, background };
}
