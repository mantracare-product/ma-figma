import type { PresetDefinition } from "../tokens";

/** Ember: warm neutrals (off-white / warm charcoal) with a saffron-orange accent; editorial and calm. */
export const ember: PresetDefinition = {
  id: "ember",
  name: "Ember",
  description: "Warm off-whites and charcoal with a saffron accent. Editorial and calm.",
  modes: {
    light: {
      neutrals: {
        canvas: "#f8f5f0", surface: "#fffdf9", "surface-subtle": "#f7f2ec", "surface-muted": "#f0e9e0", "surface-strong": "#e4dacd", "surface-stronger": "#d3c5b4",
        "line-subtle": "#ece4da", line: "#e0d5c7", "line-strong": "#cbbba8",
        fg: "#241c15", "fg-secondary": "#40342a", "fg-muted": "#67594c", "fg-subtle": "#73665a", "fg-faint": "#a09283",
        emphasis: "#2b2119", "brand-navy": "#2b2119", "brand-navy-2": "#3d3026",
      },
      seeds: { primary: "#b5470b", secondary: "#4b3526", success: "#3f7d3a", warning: "#a45d00", danger: "#c0352b", info: "#2e6a8c" },
      chroma: 0.9, tableHeader: "quiet", navActive: "emphasis",
    },
    dark: {
      neutrals: {
        canvas: "#110d0a", surface: "#1a1511", "surface-subtle": "#15110d", "surface-muted": "#221c17", "surface-strong": "#2d251f", "surface-stronger": "#3a3028",
        "line-subtle": "#251f19", line: "#322a22", "line-strong": "#43392f",
        fg: "#f2ebe2", "fg-secondary": "#d6cbbe", "fg-muted": "#b1a395", "fg-subtle": "#9f9183", "fg-faint": "#776a5d",
        emphasis: "#3b3027", "brand-navy": "#3b3027", "brand-navy-2": "#47392e",
      },
      seeds: { primary: "#f08a3e", secondary: "#c9a27c", success: "#6fbf67", warning: "#e7a640", danger: "#f0705f", info: "#6aaed6" },
      chroma: 0.8, tableHeader: "quiet", navActive: "emphasis",
    },
  },
};
