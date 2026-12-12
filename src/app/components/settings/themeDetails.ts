import { presetModes } from "../../../theme/presets";
import type { PresetDefinition } from "../../../theme/tokens";

export const modeBadge = (p: PresetDefinition) => {
  const modes = presetModes(p);
  return modes.length === 2 ? "Light + Dark" : modes[0] === "dark" ? "Dark only" : "Light only";
};

/** Copy for the drawer's Overview tab. */
export const THEME_DETAILS: Record<string, { intent: string; bestFor: string }> = {
  crystal: { intent: "Monochrome frosted glass over a soft ambient light.", bestFor: "A calm, premium look that lets data carry the colour." },
  classic: { intent: "Navy focal surfaces with the MantraAssist blue.", bestFor: "Teams who want the familiar look." },
  slate: { intent: "Flat cool greys, hairline borders and quiet table headers.", bestFor: "Dense, table-heavy work." },
  mint: { intent: "Crisp white with a green-teal primary.", bestFor: "Bright rooms and long daytime shifts." },
  ember: { intent: "Warm off-white and charcoal with a saffron accent.", bestFor: "A softer, editorial feel." },
  midnight: { intent: "Deep navy surfaces with a cyan accent.", bestFor: "Low light without pure black." },
  noir: { intent: "True black with pastel accents.", bestFor: "OLED screens and night work." },
  volt: { intent: "Black chrome and electric lime.", bestFor: "High energy and unmistakable actions." },
  orchid: { intent: "Soft lavender with violet and orchid pink.", bestFor: "An airy, gentle workspace." },
  indigo: { intent: "Crisp white with deep-indigo chrome.", bestFor: "A classic business application look." },
};
