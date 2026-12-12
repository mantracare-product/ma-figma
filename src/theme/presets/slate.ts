import type { PresetDefinition } from "../tokens";

/** Slate: cool neutral greys, hairline borders, a restrained blue accent and quiet table headers. */
export const slate: PresetDefinition = {
  id: "slate",
  name: "Slate",
  description: "Cool greys, hairline borders and a restrained blue. Quiet and dense.",
  modes: {
    light: {
      neutrals: {
        canvas: "#f5f7f9", surface: "#ffffff", "surface-subtle": "#f6f8fa", "surface-muted": "#eef1f4", "surface-strong": "#e0e5ea", "surface-stronger": "#cdd4db",
        "line-subtle": "#e5e9ee", line: "#d3dae1", "line-strong": "#b8c1ca",
        fg: "#1d2329", "fg-secondary": "#383f47", "fg-muted": "#57606a", "fg-subtle": "#646d77", "fg-faint": "#8c959f",
        emphasis: "#24292f", "brand-navy": "#24292f", "brand-navy-2": "#32383f",
      },
      seeds: { primary: "#0b64cf", secondary: "#7445d1", success: "#1a7f37", warning: "#9a6700", danger: "#cf222e", info: "#07608f" },
      tableHeader: "quiet", navActive: "tint",
    },
    dark: {
      neutrals: {
        canvas: "#0b0f14", surface: "#141a21", "surface-subtle": "#10151b", "surface-muted": "#1b222a", "surface-strong": "#252d36", "surface-stronger": "#303943",
        "line-subtle": "#1f262e", line: "#2d353e", "line-strong": "#3c4650",
        fg: "#e3e8ee", "fg-secondary": "#c4ccd4", "fg-muted": "#9aa3ad", "fg-subtle": "#87909a", "fg-faint": "#636c76",
        emphasis: "#2a323c", "brand-navy": "#2a323c", "brand-navy-2": "#333c47",
      },
      seeds: { primary: "#3b8cf6", secondary: "#a07cf0", success: "#3fb950", warning: "#d29922", danger: "#f0605a", info: "#4fa8e6" },
      chroma: 0.7, tableHeader: "quiet", navActive: "tint",
    },
  },
};
