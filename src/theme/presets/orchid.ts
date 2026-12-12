import type { PresetDefinition } from "../tokens";

/** Orchid: soft lavender with violet actions, pink highlights and floating cards. */
export const orchid: PresetDefinition = {
  id: "orchid",
  name: "Orchid",
  description: "Soft lavender, violet actions, pink highlights and floating cards.",
  solidPrimary: true,
  modes: {
    light: {
      neutrals: {
        canvas: "#f8f6ff", surface: "#ffffff", "surface-subtle": "#f5f3fb", "surface-muted": "#efecfa", "surface-strong": "#e4e0f2", "surface-stronger": "#d4cfeb",
        "line-subtle": "#ece9f7", line: "#e4e0f2", "line-strong": "#c4bee1",
        fg: "#1e1b3a", "fg-secondary": "#35315a", "fg-muted": "#5c5980", "fg-subtle": "#666389", "fg-faint": "#9a98b8",
        emphasis: "#2a2552", "brand-navy": "#2a2552", "brand-navy-2": "#3a3370",
      },
      seeds: { primary: "#6c5fd0", secondary: "#e05bd9", success: "#0f7452", warning: "#8a5d00", danger: "#c02b49", info: "#2a63c4" },
      tableHeader: "tinted", navActive: "tint",
      chart: ["#6c5fd0", "#e05bd9", "#2a8fc4", "#d18a1c", "#22936b", "#9a8cff", "#f29ae9", "#453a9c"],
      overrides: {
        "success-solid": "#0f7452", "success-on-solid": "#ffffff",
        "shadow-sm": "0 1px 3px rgb(108 95 208 / 0.1)",
        "shadow-md": "0 8px 24px -6px rgb(108 95 208 / 0.14), 0 2px 6px -2px rgb(108 95 208 / 0.1)",
        "shadow-lg": "0 24px 48px -12px rgb(108 95 208 / 0.24), 0 8px 16px -8px rgb(108 95 208 / 0.14)",
      },
    },
    dark: {
      neutrals: {
        canvas: "#0f0d1a", surface: "#17142a", "surface-subtle": "#131022", "surface-muted": "#1e1a36", "surface-strong": "#2a2547", "surface-stronger": "#363058",
        "line-subtle": "#221e3b", line: "#2a2547", "line-strong": "#453e70",
        fg: "#f2f0ff", "fg-secondary": "#d3cff0", "fg-muted": "#a8a3d0", "fg-subtle": "#928dbb", "fg-faint": "#6d6896",
        emphasis: "#29244a", "brand-navy": "#221d40", "brand-navy-2": "#2c2654",
      },
      seeds: { primary: "#9a8cff", secondary: "#ee7de8", success: "#4fd6a0", warning: "#f0c050", danger: "#ff7d95", info: "#74b4ff" },
      chroma: 0.8, tableHeader: "tinted", navActive: "tint",
      chart: ["#9a8cff", "#ee7de8", "#62c4f0", "#f0c050", "#4fd6a0", "#c5bcff", "#f8b7f3", "#6f62d0"],
      overrides: { "sidebar-bg": "#0b0a14", "header-bg": "#0f0d1a", "surface-raised": "#1e1a36" },
    },
  },
};
