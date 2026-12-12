import type { PresetDefinition } from "../tokens";

/** Midnight: deep navy surfaces with a cyan accent. Dark only. */
export const midnight: PresetDefinition = {
  id: "midnight",
  name: "Midnight",
  description: "Deep navy surfaces with a bright cyan accent. Dark only.",
  solidPrimary: true,
  modes: {
    dark: {
      neutrals: {
        canvas: "#0b1220", surface: "#121c30", "surface-subtle": "#0e1728", "surface-muted": "#18243b", "surface-strong": "#22304c", "surface-stronger": "#2d3d5e",
        "line-subtle": "#1a2740", line: "#263553", "line-strong": "#35476b",
        fg: "#eef4ff", "fg-secondary": "#ccd8ee", "fg-muted": "#9fb0cf", "fg-subtle": "#8b9cbc", "fg-faint": "#657595",
        emphasis: "#1d2b48", "brand-navy": "#17284a", "brand-navy-2": "#1f335c",
      },
      seeds: { primary: "#22d3ee", secondary: "#2dd4bf", success: "#2ed47a", warning: "#ffb020", danger: "#ff6b70", info: "#60a5fa" },
      chroma: 0.9, tableHeader: "quiet", navActive: "tint",
    },
  },
};
