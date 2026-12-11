import type { PresetDefinition } from "../tokens";

/** Midnight: true dark (black canvas, OLED-friendly) with an electric blue accent and high contrast. */
export const midnight: PresetDefinition = {
  id: "midnight",
  name: "Midnight",
  description: "True black, high contrast and an electric blue accent. Dark only.",
  modes: {
    dark: {
      neutrals: {
        canvas: "#000000", surface: "#0b0d12", "surface-subtle": "#06070a", "surface-muted": "#13161d", "surface-strong": "#1c2029", "surface-stronger": "#272c37",
        "line-subtle": "#171b22", line: "#242a35", "line-strong": "#343b49",
        fg: "#f3f6fb", "fg-secondary": "#d3dae5", "fg-muted": "#a7b1c0", "fg-subtle": "#8f9aab", "fg-faint": "#687284",
        emphasis: "#1b2030", "brand-navy": "#18203a", "brand-navy-2": "#1f2a4a",
      },
      seeds: { primary: "#2f7dff", secondary: "#8b6cff", success: "#2ed47a", warning: "#ffb020", danger: "#ff5a5f", info: "#35b8ff" },
      chroma: 1, tableHeader: "quiet", navActive: "tint",
    },
  },
};
