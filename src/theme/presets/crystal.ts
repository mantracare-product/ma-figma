import type { ModeSpec, PresetDefinition } from "../tokens";

/** Status chips: translucent tint, 25% border. */
const chips = (success: string, danger: string, warning: string, fg: [string, string, string]) => ({
  "success-bg": `rgb(${success} / 0.12)`, "success-border": `rgb(${success} / 0.25)`, "success-fg": fg[0],
  "danger-bg": `rgb(${danger} / 0.12)`, "danger-border": `rgb(${danger} / 0.25)`, "danger-fg": fg[1],
  "warning-bg": `rgb(${warning} / 0.12)`, "warning-border": `rgb(${warning} / 0.25)`, "warning-fg": fg[2],
});

const dark: ModeSpec = {
  neutrals: {
    canvas: "#050505", surface: "#111111", "surface-subtle": "#0a0a0a", "surface-muted": "#181818", "surface-strong": "#222222", "surface-stronger": "#2e2e2e",
    "line-subtle": "#1d1d1d", line: "#272727", "line-strong": "#3a3a3a",
    fg: "#fafafa", "fg-secondary": "#d4d4d4", "fg-muted": "#a3a3a3", "fg-subtle": "#8c8c8c", "fg-faint": "#6b6b6b",
    emphasis: "#262626", "brand-navy": "#1f1f1f", "brand-navy-2": "#2a2a2a", brand: "#fafafa", "brand-fg": "#fafafa",
  },
  seeds: { primary: "#fafafa", secondary: "#a3a3a3", success: "#34d399", warning: "#fbbf24", danger: "#f87171", info: "#60a5fa" },
  chroma: 0.75, tableHeader: "quiet", navActive: "tint",
  chart: ["#fafafa", "#34d399", "#bdbdbd", "#8f8f8f", "#6b6b6b", "#dddddd", "#565656", "#a8a8a8"],
  overrides: {
    ...chips("52 211 153", "248 113 113", "251 191 36", ["#34d399", "#f87171", "#fbbf24"]),
    secondary: "rgb(255 255 255 / 0.1)", "fg-on-secondary": "#fafafa", "secondary-hover": "rgb(255 255 255 / 0.14)", "secondary-active": "rgb(255 255 255 / 0.18)",
    "sidebar-item-active-bg": "rgb(255 255 255 / 0.1)", "sidebar-item-active-fg": "#fafafa", "sidebar-item-hover-bg": "rgb(255 255 255 / 0.04)",
    ring: "rgb(255 255 255 / 0.6)", "chart-grid": "rgb(255 255 255 / 0.06)",
    "glass-bg": "rgb(255 255 255 / 0.035)", "glass-bg-strong": "rgb(18 18 18 / 0.92)", "glass-border": "rgb(255 255 255 / 0.08)",
    "glass-border-highlight": "rgb(255 255 255 / 0.18)", "glass-inset-highlight": "rgb(255 255 255 / 0.06)",
    "glass-blur": "20px", "glass-saturate": "140%", "glass-noise-opacity": "0.025", "glass-shadow": "0 8px 32px rgb(0 0 0 / 0.45)",
    "glass-ambient-1": "rgb(255 255 255 / 0.06)", "glass-ambient-2": "rgb(255 255 255 / 0.05)",
  },
};

const light: ModeSpec = {
  neutrals: {
    canvas: "#e9eef6", surface: "#ffffff", "surface-subtle": "#f6f8fc", "surface-muted": "#e6eaf2", "surface-strong": "#dbe1ec", "surface-stronger": "#cbd3e1",
    "line-subtle": "#e3e8f0", line: "#d6dce7", "line-strong": "#bcc4d3",
    fg: "#0a0a0a", "fg-secondary": "#262626", "fg-muted": "#52525b", "fg-subtle": "#62626b", "fg-faint": "#8e8e96",
    emphasis: "#171717", "brand-navy": "#171717", "brand-navy-2": "#2b2b2b",
  },
  seeds: { primary: "#171717", secondary: "#52525b", success: "#047857", warning: "#92600a", danger: "#c02626", info: "#1d5fc4" },
  tableHeader: "quiet", navActive: "tint",
  chart: ["#171717", "#059669", "#52525b", "#8e8e96", "#b4b4bb", "#333338", "#d4d4d8", "#6f6f78"],
  overrides: {
    "sidebar-item-active-bg": "rgb(10 10 10 / 0.07)", "sidebar-item-active-fg": "#0a0a0a",
    "glass-bg": "rgb(255 255 255 / 0.55)", "glass-bg-strong": "rgb(255 255 255 / 0.94)", "glass-border": "rgb(0 0 0 / 0.06)",
    "glass-border-highlight": "rgb(255 255 255 / 0.9)", "glass-inset-highlight": "rgb(255 255 255 / 0.7)",
    "glass-blur": "18px", "glass-saturate": "140%", "glass-noise-opacity": "0.02", "glass-shadow": "0 8px 30px rgb(0 0 0 / 0.06)",
    "glass-ambient-1": "rgb(255 255 255 / 0.95)", "glass-ambient-2": "rgb(96 130 190 / 0.24)",
  },
};

/** Crystal: monochrome frosted glass over a soft ambient light. */
export const crystal: PresetDefinition = {
  id: "crystal",
  name: "Crystal",
  description: "Monochrome frosted glass with hairline luminous edges.",
  solidPrimary: true,
  glass: true,
  modes: { light, dark },
};
