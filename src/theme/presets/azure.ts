import type { PresetDefinition } from "../tokens";

/** Sky rather than royal blue: anything nearer #1b6fd6 reads as Slate (check:theme-distinct). */
const PRIMARY = "#007cab";

/** Azure: white rail, sky blue and teal. The airy companion to Cobalt. */
export const azure: PresetDefinition = {
  id: "azure",
  name: "Azure",
  description: "Airy sky blue and teal on white, a calm clinical look.",
  solidPrimary: true,
  modes: {
    light: {
      neutrals: {
        canvas: "#f3f8fc", surface: "#ffffff", "surface-subtle": "#eef5fb", "surface-muted": "#e8f1f9", "surface-strong": "#dde8f2", "surface-stronger": "#c9d9e8",
        "line-subtle": "#e8f0f7", line: "#dde8f2", "line-strong": "#b9cbdd",
        fg: "#0c2438", "fg-secondary": "#24415a", "fg-muted": "#526a80", "fg-subtle": "#566f85", "fg-faint": "#8aa0b4",
        emphasis: "#10395c", "brand-navy": "#007cab", "brand-navy-2": "#00668f",
      },
      seeds: { primary: PRIMARY, secondary: "#0e9aa7", success: "#0b7a70", warning: "#8a5a00", danger: "#b4234a", info: "#00668f" },
      tableHeader: "quiet", navActive: "tint",
      chart: [PRIMARY, "#0e9aa7", "#6c8cf0", "#f2a65a", "#8bd3c7", "#00668f", "#b8cbe0", "#526a80"],
      primaryOverrides: {
        "primary-hover": "#006d97", "primary-700": "#006d97", "primary-active": "#005a7e",
        link: "#00668f", "link-hover": "#005a7e", "brand-fg": "#00668f",
        "primary-subtle-bg": "#e0f3fb", "primary-subtle-fg": "#00668f",
        "sidebar-item-active-bg": "#e0f3fb", "sidebar-item-active-fg": "#00668f",
        "primary-fg-600": "#00668f",
      },
      overrides: {
        "secondary-subtle-fg": "#0b7a85",
        "success-bg": "#dcf4f1", "success-fg": "#0a6b62", "success-fg-600": "#0a6b62", "success-solid": "#0b7a70", "success-on-solid": "#ffffff",
        "warning-bg": "#fff2d9", "warning-fg": "#855600",
        "danger-bg": "#ffe9ee", "danger-fg": "#ab1f45",
        "info-bg": "#e0f3fb", "info-fg": "#00668f",
        "shadow-sm": "0 2px 6px rgb(0 124 171 / 0.06)",
        "shadow-md": "0 8px 24px rgb(0 124 171 / 0.08)",
        "shadow-lg": "0 24px 56px -12px rgb(0 124 171 / 0.2), 0 8px 20px -10px rgb(0 124 171 / 0.12)",
      },
    },
    dark: {
      neutrals: {
        canvas: "#08161f", surface: "#0f2230", "surface-subtle": "#0b1d29", "surface-muted": "#152c3d", "surface-strong": "#1f3b50", "surface-stronger": "#2a4a62",
        "line-subtle": "#163042", line: "#1f3b50", "line-strong": "#3a5d76",
        fg: "#e6f2fb", "fg-secondary": "#c7dbea", "fg-muted": "#9fb8cc", "fg-subtle": "#8ea8bd", "fg-faint": "#66829a",
        emphasis: "#1d3b52", "brand-navy": "#123a5c", "brand-navy-2": "#164770",
      },
      seeds: { primary: "#1caae6", secondary: "#2dc4cf", success: "#4fd1ac", warning: "#efc163", danger: "#f78ca0", info: "#74bdf7" },
      chroma: 0.85, tableHeader: "quiet", navActive: "tint",
      chart: ["#1caae6", "#2dc4cf", "#8aa5f5", "#f2b276", "#8bd3c7", "#7cc4ff", "#b9a7f0", "#8ea8bd"],
      overrides: { "sidebar-bg": "#0b1d29" },
    },
  },
};
