import type { ModeSpec, PresetDefinition } from "../tokens";

const dark: ModeSpec = {
  neutrals: {
    canvas: "#0a0a0a", surface: "#131312", "surface-subtle": "#0e0e0d", "surface-muted": "#1c1d1b", "surface-strong": "#222322", "surface-stronger": "#2f302e",
    "line-subtle": "#1f201e", line: "#2a2b2a", "line-strong": "#454742",
    fg: "#f3fcec", "fg-secondary": "#d6decf", "fg-muted": "#9c999a", "fg-subtle": "#8a8a88", "fg-faint": "#737372",
    emphasis: "#222322", "brand-navy": "#1a1b19", "brand-navy-2": "#222322",
  },
  seeds: { primary: "#a3ff3c", secondary: "#f3fcec", success: "#8ee53f", warning: "#ffd24a", danger: "#ff6b6b", info: "#6cc7ff" },
  chroma: 0.9, tableHeader: "quiet", navActive: "tint",
  chart: ["#a3ff3c", "#f3fcec", "#6cc7ff", "#ffd24a", "#ff6b6b", "#5da825", "#a09d9e", "#d5ffa6"],
  overrides: {
    "sidebar-bg": "#070707", "header-bg": "#0a0a0a",
    "sidebar-item-active-bg": "#a3ff3c", "sidebar-item-active-fg": "#0a0a0a",
    secondary: "#f3fcec", "fg-on-secondary": "#0a0a0a",
  },
};

/** Volt: black with electric lime. Light mode keeps a dark sidebar; lime is only ever a fill. */
export const volt: PresetDefinition = {
  id: "volt",
  name: "Volt",
  description: "Black and electric lime with confident pill highlights.",
  solidPrimary: true,
  modes: {
    dark,
    light: {
      neutrals: {
        canvas: "#f6f6f2", surface: "#ffffff", "surface-subtle": "#fafaf7", "surface-muted": "#eeeee8", "surface-strong": "#e4e4dc", "surface-stronger": "#d3d3c9",
        "line-subtle": "#ecece6", line: "#e4e4dc", "line-strong": "#c2c2b6",
        fg: "#0a0a0a", "fg-secondary": "#2a2a27", "fg-muted": "#55564f", "fg-subtle": "#64655e", "fg-faint": "#8d8e86",
        emphasis: "#131312", "brand-navy": "#131312", "brand-navy-2": "#222322",
      },
      seeds: { primary: "#a3ff3c", secondary: "#131312", success: "#2f7a0c", warning: "#8a6100", danger: "#c22d2d", info: "#1668a8" },
      tableHeader: "quiet", navActive: "tint",
      chart: ["#3f7d00", "#0a0a0a", "#1668a8", "#b07c00", "#c22d2d", "#77b52f", "#63645d", "#9ccf5c"],
      primaryOverrides: { link: "#3f7d00", "link-hover": "#2f5f00", "brand-fg": "#3f7d00", ring: "#3f7d00", "primary-border": "#3f7d00" },
      overrides: { "info-solid": "#145f9a", "info-on-solid": "#ffffff" },
      sidebarScope: dark,
    },
  },
};
