import type { ModeSpec, PresetDefinition } from "../tokens";

/** The solid blue rail (and logo block). White ink; icons are softened in presets.css. */
const rail = (base: string, deeper: string, hover: string, line: string, activeBg: string, activeFg: string): ModeSpec => ({
  neutrals: {
    canvas: base, surface: base, "surface-subtle": deeper, "surface-muted": hover, "surface-strong": hover, "surface-stronger": line,
    "line-subtle": hover, line, "line-strong": "#aebdf0",
    fg: "#ffffff", "fg-secondary": "#f4f6ff", "fg-muted": "#eaeeff", "fg-subtle": "#e8ecff", "fg-faint": "#c3cef2",
    emphasis: deeper, "brand-navy": deeper, "brand-navy-2": hover, "brand-fg": "#ffffff",
  },
  seeds: { primary: "#a9bcff", secondary: "#c5bdff", success: "#8ed9c2", warning: "#f4d37a", danger: "#f5a699", info: "#bfe0ff" },
  chroma: 0.7, tableHeader: "quiet", navActive: "tint",
  overrides: {
    "sidebar-bg": base, "sidebar-fg": "#f4f6ff", "sidebar-item-active-bg": activeBg, "sidebar-item-active-fg": activeFg,
    "sidebar-item-hover-bg": hover, ring: "#ffffff",
    "surface-raised": base, "surface-overlay": deeper, popover: deeper,
  },
});

/** Cobalt: a periwinkle-blue rail, soft lavender canvas, white floating cards and pastel accents. */
export const cobalt: PresetDefinition = {
  id: "cobalt",
  name: "Cobalt",
  description: "Periwinkle blue rail, soft lavender canvas and pastel accents for clinical dashboards.",
  solidPrimary: true,
  railScope: true,
  modes: {
    light: {
      neutrals: {
        canvas: "#e6e9f5", surface: "#ffffff", "surface-subtle": "#f6f7fd", "surface-muted": "#eef0fa", "surface-strong": "#e3e6f3", "surface-stronger": "#d3d8ee",
        "line-subtle": "#eceef8", line: "#e3e6f3", "line-strong": "#c2c8e4",
        fg: "#1d2447", "fg-secondary": "#343c66", "fg-muted": "#535a82", "fg-subtle": "#5b628c", "fg-faint": "#9aa0c3",
        emphasis: "#263170", "brand-navy": "#4264d0", "brand-navy-2": "#3a58bb",
      },
      seeds: { primary: "#4264d0", secondary: "#645ad5", success: "#126f5e", warning: "#8a5a00", danger: "#b93b36", info: "#3a58bb" },
      tableHeader: "quiet", navActive: "tint",
      chart: ["#4264d0", "#645ad5", "#ef7fe1", "#f5a699", "#5fd1c0", "#f4d37a", "#8ed9c2", "#9aa0c3"],
      primaryOverrides: {
        "primary-hover": "#3a58bb", "primary-700": "#3a58bb", "primary-active": "#314ca4",
        link: "#3a58bb", "link-hover": "#314ca4", "brand-fg": "#3a58bb",
        "table-row-selected": "#eceffa", selection: "#e3e8f9",
        "chip-accent-bg": "#dcefff", "chip-accent-fg": "#3a58bb",
      },
      overrides: {
        "header-bg": "#f6f7fd", "table-row-hover": "#f2f4fc", "success-fg-600": "#126f5e",
        "success-bg": "#d7f7f4", "success-fg": "#126f5e", "success-border": "rgb(18 111 94 / 0.2)", "success-solid": "#126f5e", "success-on-solid": "#ffffff",
        "danger-bg": "#ffeded", "danger-fg": "#b93b36", "danger-border": "rgb(185 59 54 / 0.2)",
        "warning-bg": "#fff4d6", "warning-fg": "#8a5a00", "warning-border": "rgb(138 90 0 / 0.2)",
        "info-bg": "#dcefff", "info-fg": "#3a58bb", "info-border": "rgb(58 88 187 / 0.2)",
        "gradient-accent": "linear-gradient(90deg, #645ad5, #ef7fe1)",
        "shadow-sm": "0 2px 8px rgb(66 100 208 / 0.08)",
        "shadow-md": "0 10px 30px rgb(66 100 208 / 0.1)",
        "shadow-lg": "0 24px 56px -12px rgb(66 100 208 / 0.24), 0 8px 20px -10px rgb(66 100 208 / 0.16)",
      },
      sidebarScope: rail("#4264d0", "#3c5cc4", "#3a58bb", "#6a86dc", "#ffffff", "#3a58bb"),
    },
    dark: {
      neutrals: {
        canvas: "#0a1530", surface: "#111f43", "surface-subtle": "#0e1a3a", "surface-muted": "#172754", "surface-strong": "#223568", "surface-stronger": "#2d437c",
        "line-subtle": "#1a2a55", line: "#233567", "line-strong": "#3c5290",
        fg: "#eaf0ff", "fg-secondary": "#cdd7f7", "fg-muted": "#a3b0e0", "fg-subtle": "#91a0d4", "fg-faint": "#6a78ab",
        emphasis: "#22336b", "brand-navy": "#1b2f72", "brand-navy-2": "#243a87",
      },
      seeds: { primary: "#7d98ff", secondary: "#9a8ff2", success: "#7fd3bc", warning: "#e9c873", danger: "#f29a91", info: "#8ec5ff" },
      chroma: 0.85, tableHeader: "quiet", navActive: "tint",
      chart: ["#7d98ff", "#9a8ff2", "#e595da", "#eea99f", "#6ec9ba", "#e6cb7e", "#8ed9c2", "#8b96c4"],
      overrides: { "sidebar-bg": "#14245c", "gradient-accent": "linear-gradient(90deg, #9a8ff2, #e595da)" },
      sidebarScope: rail("#14245c", "#112051", "#1e3174", "#2d4391", "#33509f", "#ffffff"),
    },
  },
};
