import type { ModeSpec, PresetDefinition } from "../tokens";

/** The deep indigo panel used as the sidebar in light mode. */
const panel: ModeSpec = {
  neutrals: {
    canvas: "#2a2780", surface: "#2e2a8f", "surface-subtle": "#2a2780", "surface-muted": "#39349e", "surface-strong": "#4640b0", "surface-stronger": "#534dbe",
    "line-subtle": "#3b36a0", line: "#46419f", "line-strong": "#8a86da",
    fg: "#ffffff", "fg-secondary": "#e4e3fb", "fg-muted": "#c9c7f0", "fg-subtle": "#bbb9ea", "fg-faint": "#9e9bd8",
    emphasis: "#4a45bd", "brand-navy": "#4a45bd", "brand-navy-2": "#5751c8",
  },
  seeds: { primary: "#b4a9ff", secondary: "#8f85f0", success: "#6ee7b7", warning: "#fcd34d", danger: "#fda4af", info: "#93c5fd" },
  chroma: 0.6, tableHeader: "quiet", navActive: "tint",
  overrides: { "sidebar-bg": "#2e2a8f", "sidebar-item-active-bg": "#4b46b8", "sidebar-item-active-fg": "#ffffff", "sidebar-item-hover-bg": "#39349e" },
};

/** Indigo: crisp white B2B with a deep indigo sidebar and hairline cards. */
export const indigo: PresetDefinition = {
  id: "indigo",
  name: "Indigo",
  description: "Crisp white, indigo actions and a deep indigo sidebar.",
  solidPrimary: true,
  modes: {
    light: {
      neutrals: {
        canvas: "#f8f8fa", surface: "#ffffff", "surface-subtle": "#fafafc", "surface-muted": "#f0f1f6", "surface-strong": "#e5e7ef", "surface-stronger": "#d5d8e4",
        "line-subtle": "#eceef4", line: "#e5e7ef", "line-strong": "#c4c8d8",
        fg: "#0f1230", "fg-secondary": "#2a2e4c", "fg-muted": "#555a72", "fg-subtle": "#656a82", "fg-faint": "#8a8fa8",
        emphasis: "#1e1b5c", "brand-navy": "#2e2a8f", "brand-navy-2": "#3b35b0",
      },
      seeds: { primary: "#5b4bd5", secondary: "#2e2a8f", success: "#0c7350", warning: "#8a5d00", danger: "#c22d3f", info: "#2560c0" },
      tableHeader: "quiet", navActive: "tint",
      chart: ["#5b4bd5", "#2e2a8f", "#2a8fc4", "#c98515", "#22936b", "#9d92ea", "#c22d6b", "#8a8fa8"],
      primaryOverrides: { link: "#4c3ec0", "primary-hover": "#4c3ec0", "brand-fg": "#4c3ec0" },
      overrides: { "success-solid": "#0c7350", "success-on-solid": "#ffffff" },
      sidebarScope: panel,
    },
    dark: {
      neutrals: {
        canvas: "#0e1022", surface: "#151833", "surface-subtle": "#11142b", "surface-muted": "#1c2040", "surface-strong": "#262a52", "surface-stronger": "#323767",
        "line-subtle": "#1f2344", line: "#262a52", "line-strong": "#424879",
        fg: "#eef0ff", "fg-secondary": "#cfd2ee", "fg-muted": "#a5aad0", "fg-subtle": "#8d92bb", "fg-faint": "#686e9a",
        emphasis: "#242861", "brand-navy": "#1d2150", "brand-navy-2": "#272b66",
      },
      seeds: { primary: "#7c6cf0", secondary: "#4f48c4", success: "#46d19a", warning: "#eebd4f", danger: "#f87f8d", info: "#6fb0fa" },
      chroma: 0.8, tableHeader: "quiet", navActive: "tint",
      chart: ["#7c6cf0", "#62c4f0", "#46d19a", "#eebd4f", "#f87f8d", "#b3a8ff", "#e08be8", "#8d92bb"],
      overrides: { "sidebar-bg": "#0a0b1a", "header-bg": "#0e1022" },
    },
  },
};
