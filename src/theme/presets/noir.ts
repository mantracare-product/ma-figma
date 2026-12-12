import type { PresetDefinition } from "../tokens";

/** Noir: true black with pastel accents and an electric blue action colour. */
export const noir: PresetDefinition = {
  id: "noir",
  name: "Noir",
  description: "True black, pastel accents and an electric blue action colour. Dark only.",
  solidPrimary: true,
  modes: {
    dark: {
      neutrals: {
        canvas: "#020109", surface: "#151517", "surface-subtle": "#0c0b12", "surface-muted": "#1d1d1f", "surface-strong": "#242427", "surface-stronger": "#2d2d30",
        "line-subtle": "#202024", line: "#2d2d30", "line-strong": "#47474e",
        fg: "#ffffff", "fg-secondary": "#d6dae3", "fg-muted": "#919bae", "fg-subtle": "#848da1", "fg-faint": "#5f6678",
        emphasis: "#222222", "brand-navy": "#1d1d1d", "brand-navy-2": "#26262a",
      },
      seeds: { primary: "#2f5bff", secondary: "#f4a06b", success: "#7cf0a8", warning: "#f6dc7d", danger: "#f08a8a", info: "#6c8dff" },
      chroma: 0.85, tableHeader: "quiet", navActive: "tint",
      chart: ["#6c8dff", "#f4a06b", "#f6dc7d", "#7cf0a8", "#f08a8a", "#a9b9ff", "#ffc9a3", "#b6f7cf"],
      primaryOverrides: { link: "#7b9bff", "brand-fg": "#7b9bff" },
      overrides: {
        "sidebar-bg": "#07060d", "header-bg": "#07060d", "surface-raised": "#1d1d1d", "surface-overlay": "#222222",
        "sidebar-item-active-bg": "#f5f3ff", "sidebar-item-active-fg": "#0b0a12",
        "surface-spotlight": "#f5f3ff", "surface-spotlight-fg": "#14121c",
        "kpi-tile-1": "#8aa4ff", "kpi-tile-2": "#f4a06b", "kpi-tile-3": "#f6dc7d", "kpi-tile-4": "#7cf0a8", "kpi-tile-fg": "#0b0a12",
      },
    },
  },
};
