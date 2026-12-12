import type { PresetDefinition } from "../tokens";

/** Mint: crisp white surfaces, high contrast, a confident green-teal primary and clean pill badges. */
export const mint: PresetDefinition = {
  id: "mint",
  name: "Mint",
  description: "Crisp white surfaces, high contrast and a confident green-teal primary.",
  modes: {
    light: {
      neutrals: {
        canvas: "#f6f8f7", surface: "#ffffff", "surface-subtle": "#f4f7f6", "surface-muted": "#ecf1ef", "surface-strong": "#dde6e2", "surface-stronger": "#c8d4cf",
        "line-subtle": "#e6ecea", line: "#d8e1dd", "line-strong": "#bccac4",
        fg: "#0c1915", "fg-secondary": "#26362f", "fg-muted": "#4a5a54", "fg-subtle": "#5a6a64", "fg-faint": "#87958f",
        emphasis: "#0d2620", "brand-navy": "#0d2620", "brand-navy-2": "#143a30",
      },
      seeds: { primary: "#047a5a", secondary: "#0e3d5e", success: "#047a5a", warning: "#b45309", danger: "#d1262f", info: "#0e6ba8" },
      tableHeader: "quiet", navActive: "tint",
    },
    dark: {
      neutrals: {
        canvas: "#070e0c", surface: "#0d1815", "surface-subtle": "#0a1411", "surface-muted": "#14221e", "surface-strong": "#1c2d28", "surface-stronger": "#263a34",
        "line-subtle": "#17241f", line: "#21332d", "line-strong": "#2e443c",
        fg: "#e3efea", "fg-secondary": "#c2d3cc", "fg-muted": "#95a9a1", "fg-subtle": "#83978f", "fg-faint": "#5f726b",
        emphasis: "#1a2e28", "brand-navy": "#1a2e28", "brand-navy-2": "#213a32",
      },
      seeds: { primary: "#20b486", secondary: "#4a9fd8", success: "#2fbf8a", warning: "#e0a23a", danger: "#ef6461", info: "#45a6e0" },
      chroma: 0.8, tableHeader: "quiet", navActive: "tint",
    },
  },
};
