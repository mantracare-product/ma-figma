import type { ModeSpec, PresetDefinition, TokenMap } from "../tokens";

/** Sage lime: the soft replacement for the original neon. Fills only; text on light uses olive. */
const LIME = "#b7d95f";
const INK = "#11150a";
const tint = (alpha: number) => `rgb(183 217 95 / ${alpha})`;

/** Flat fill states and matching ink. Dropped when the user picks their own primary. */
const fill: TokenMap = {
  primary: LIME, "primary-500": LIME, "primary-600": LIME,
  "primary-hover": "#a9cb52", "primary-700": "#a9cb52", "primary-active": "#9bbd45",
  "fg-on-primary": INK, "primary-foreground": INK, "accent-foreground": INK, "sidebar-primary-foreground": INK,
  "primary-subtle-bg": tint(0.12), "primary-50": tint(0.12), "primary-200": tint(0.28),
};

const dark: ModeSpec = {
  neutrals: {
    canvas: "#0a0a0a", surface: "#131312", "surface-subtle": "#0e0e0d", "surface-muted": "#1c1d1b", "surface-strong": "#222322", "surface-stronger": "#2f302e",
    "line-subtle": "#1f201e", line: "#2a2b2a", "line-strong": "#454742",
    fg: "#f3fcec", "fg-secondary": "#d6decf", "fg-muted": "#9c999a", "fg-subtle": "#8a8a88", "fg-faint": "#737372",
    emphasis: "#222322", "brand-navy": "#1a1b19", "brand-navy-2": "#222322",
  },
  seeds: { primary: LIME, secondary: "#f3fcec", success: "#3ecf95", warning: "#f5b942", danger: "#f87171", info: "#6cc7ff" },
  chroma: 0.9, tableHeader: "quiet", navActive: "tint",
  chart: [LIME, "#e4e6df", "#7f9448", "#9a9d92", "#d9ebac", "#62665a", "#a7c27a", "#c4c6bd"],
  primaryOverrides: {
    ...fill, link: "#c5df86", "link-hover": "#d6eaa6", "brand-fg": "#c5df86", ring: tint(0.55),
    "table-row-selected": tint(0.1), selection: tint(0.12),
  },
  overrides: {
    "sidebar-bg": "#070707", "header-bg": "#0a0a0a",
    "sidebar-item-active-bg": LIME, "sidebar-item-active-fg": INK,
    secondary: "#f3fcec", "fg-on-secondary": "#0a0a0a",
  },
};

/** Volt: black with a soft sage lime. Light mode keeps a dark sidebar; lime is only ever a fill. */
export const volt: PresetDefinition = {
  id: "volt",
  name: "Volt",
  description: "Black and soft lime with calm, confident highlights.",
  solidPrimary: true,
  maxChroma: 0.2,
  modes: {
    dark,
    light: {
      neutrals: {
        canvas: "#f6f6f2", surface: "#ffffff", "surface-subtle": "#fafaf7", "surface-muted": "#eeeee8", "surface-strong": "#e4e4dc", "surface-stronger": "#d3d3c9",
        "line-subtle": "#ecece6", line: "#e4e4dc", "line-strong": "#c2c2b6",
        fg: "#0a0a0a", "fg-secondary": "#2a2a27", "fg-muted": "#55564f", "fg-subtle": "#64655e", "fg-faint": "#8d8e86",
        emphasis: "#131312", "brand-navy": "#131312", "brand-navy-2": "#222322",
      },
      seeds: { primary: LIME, secondary: "#131312", success: "#0f7a58", warning: "#8a5a00", danger: "#c22d2d", info: "#1668a8" },
      tableHeader: "quiet", navActive: "tint",
      chart: ["#6f8f22", "#2a2a27", LIME, "#7c7e74", "#4a6a10", "#b9bbb1", "#93ad4c", "#55564f"],
      primaryOverrides: {
        ...fill, link: "#4a6a10", "link-hover": "#3b550c", "brand-fg": "#4a6a10", ring: "#4a6a10", "primary-border": "#4a6a10",
        "primary-fg-500": "#5f8016", "primary-fg-600": "#4a6a10", "primary-fg-700": "#3f5a0e",
        "table-row-selected": "#f6faeb", selection: "#eef6da",
      },
      overrides: { "info-solid": "#145f9a", "info-on-solid": "#ffffff" },
      sidebarScope: dark,
    },
  },
};
