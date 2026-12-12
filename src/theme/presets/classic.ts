import type { PresetDefinition, TokenMap } from "../tokens";

/**
 * MantraAssist Classic. Light = the pre-theming UI, value for value: every token is pinned to what
 * the app rendered before (Tailwind v4 palette values, the legacy hex from DESIGN.md, and the
 * variables ThemeProvider used to write inline). Dark = a designed navy-slate theme.
 */

// What ThemeProvider applied inline on <html> for the light palette (+ blue accent override).
const LEGACY_INLINE_LIGHT: TokenMap = {
  background: "#F8FAFC", foreground: "#0F172A", card: "#FFFFFF", "card-foreground": "#0F172A",
  popover: "#FFFFFF", "popover-foreground": "#0F172A", primary: "#2563EB", "primary-foreground": "#FFFFFF",
  "primary-hover": "#1D4ED8", "primary-active": "#1E40AF", secondary: "#10B981", "secondary-foreground": "#FFFFFF",
  muted: "#F1F5F9", "muted-foreground": "#94A3B8", accent: "#2563EB", "accent-foreground": "#FFFFFF",
  destructive: "#DC2626", "destructive-foreground": "#FFFFFF", "destructive-hover": "#DC2626",
  border: "#E2E8F0", input: "#E2E8F0", "input-background": "#FFFFFF", "switch-background": "#E2E8F0", ring: "#2563EB",
  sidebar: "#FFFFFF", "sidebar-foreground": "#0F172A", "sidebar-primary": "#2563EB", "sidebar-primary-foreground": "#FFFFFF",
  "sidebar-accent": "#DBEAFE", "sidebar-accent-foreground": "#2563EB", "sidebar-border": "#E2E8F0", "sidebar-ring": "#1456f0",
  "surface-hover": "#F1F5F9", "chart-1": "#2563EB", "chart-2": "#10B981", "chart-3": "#2563EB", "chart-4": "#F59E0B", "chart-5": "#DC2626",
  success: "#10B981", "success-bg": "#10B98120", warning: "#F59E0B", "warning-bg": "#F59E0B20", error: "#DC2626", "error-bg": "#DC262620",
  "bg-app": "#F8FAFC", "bg-surface": "#FFFFFF", "bg-surface-alt": "#F1F5F9", "text-primary": "#0F172A", "text-secondary": "#475569",
  "text-muted": "#94A3B8", "text-subtle": "#94a3b8", "text-ultra-muted": "#8e8e93", "text-inverse": "#FFFFFF",
  "border-default": "#E2E8F0", "accent-primary": "#2563EB", "sidebar-bg": "#FFFFFF",
};

// Semantic tokens pinned to the values the UI used for those roles. `tw:<family-step>` = the Tailwind v4
// palette colour, resolved from node_modules/tailwindcss/theme.css by scripts/theme/build-css.ts.
const CLASSIC_SEMANTIC_LIGHT: TokenMap = {
  "fg-on-primary": "#FFFFFF", link: "tw:blue-600", "link-hover": "tw:blue-700",
  "primary-subtle-bg": "tw:blue-50", "primary-subtle-fg": "tw:blue-700",
  "secondary-hover": "#059669", "secondary-active": "#047857", "secondary-subtle-bg": "#ecfdf5", "secondary-subtle-fg": "#047857", "fg-on-secondary": "#FFFFFF",
  selection: "#e8f0fe", hover: "tw:slate-100", active: "tw:slate-200",
  placeholder: "tw:slate-400",
  "surface-raised": "#FFFFFF", "surface-overlay": "#FFFFFF",
  "border-subtle": "tw:slate-100", "border-strong": "tw:slate-300",
  "success-fg": "tw:emerald-700", "success-bg": "#10B98120", "success-border": "tw:emerald-200", "success-solid": "tw:emerald-600", "success-on-solid": "#FFFFFF",
  "warning-fg": "tw:amber-800", "warning-border": "tw:amber-200", "warning-solid": "tw:amber-600", "warning-on-solid": "#FFFFFF",
  "danger-fg": "tw:red-700", "danger-bg": "tw:red-50", "danger-border": "tw:red-200", "danger-solid": "tw:red-600", "danger-on-solid": "#FFFFFF",
  "info-fg": "tw:sky-700", "info-bg": "tw:sky-50", "info-border": "tw:sky-200", "info-solid": "tw:sky-600", "info-on-solid": "#FFFFFF",
  "chart-6": "#d55e00", "chart-7": "#7c3aed", "chart-8": "#0f766e", "chart-grid": "#E2E8F0", "chart-axis": "#64748B",
  "sidebar-fg": "#475569", "sidebar-item-active-bg": "#1E293B", "sidebar-item-active-fg": "#FFFFFF", "sidebar-item-hover-bg": "tw:gray-50",
  "header-bg": "#FFFFFF", "table-header-from": "#181e25", "table-header-to": "#2c3e50", "table-header-fg": "#FFFFFF", "table-header-icon": "tw:gray-200", "table-header-strong": "tw:slate-900", "table-header-navy": "#1e293b",
  "series-1": "#3B82F6", "series-2": "#10B981", "series-3": "#F59E0B", "series-4": "#8B5CF6", "series-5": "#EC4899", "series-6": "#06B6D4", "series-7": "#6366F1", "series-8": "#F97316", "series-9": "#14B8A6",
  "table-header-border": "#E2E8F0",
  "table-row-hover": "#F1F5F9", "table-row-selected": "#E8F0FE", "card-bg": "#FFFFFF", "input-bg": "#FFFFFF", "input-border": "#E2E8F0", "control-border": "#E2E8F0",
  "badge-bg": "tw:slate-100", "badge-fg": "tw:slate-700", "badge-border": "tw:slate-200",
  "glass-bg": "rgb(255 255 255 / 0.6)", "glass-border": "rgb(226 232 240 / 0.7)",
};

export const classic: PresetDefinition = {
  id: "classic",
  name: "MantraAssist Classic",
  description: "The familiar MantraAssist look: navy focal surfaces and brand blue.",
  exactLight: { ...CLASSIC_SEMANTIC_LIGHT, ...LEGACY_INLINE_LIGHT },
  modes: {
    light: {
      neutrals: {
        canvas: "#fafafa", surface: "#ffffff", "surface-subtle": "#f8fafc", "surface-muted": "#f1f5f9", "surface-strong": "#e2e8f0",
        "line-subtle": "#f1f5f9", line: "#e2e8f0", "line-strong": "#cbd5e1", fg: "#0f172a", "fg-muted": "#64748b", "fg-subtle": "#94a3b8",
        emphasis: "#0f172a", "brand-navy": "#181e25", "brand-navy-2": "#2c3e50", brand: "#1456f0",
      },
      seeds: { primary: "#2563eb", secondary: "#10b981", success: "#059669", warning: "#d97706", danger: "#dc2626", info: "#0284c7" },
      tableHeader: "navy", navActive: "emphasis",
    },
    // Designed navy-slate dark: layered surfaces (canvas < inset < surface < raised), visible borders,
    // a brighter header band, readable links.
    dark: {
      neutrals: {
        canvas: "#0a0f1a", surface: "#111a2b", "surface-subtle": "#0d1524", "surface-muted": "#18233a", "surface-strong": "#22304a", "surface-stronger": "#2c3c59",
        "line-subtle": "#1a2539", line: "#243149", "line-strong": "#334360",
        fg: "#e7ecf4", "fg-secondary": "#c5cfdd", "fg-muted": "#9aa7ba", "fg-subtle": "#8593a8", "fg-faint": "#64728a",
        emphasis: "#26344f", "emphasis-soft": "#2c3b58", "emphasis-muted": "#344566", "emphasis-deep": "#1d2840",
        "brand-navy": "#2a3b61", "brand-navy-2": "#33476f", brand: "#4d8bff", "brand-fg": "#7aa7ff",
        "fg-display": "#eef2f8", "fg-body": "#c5cfdd",
      },
      seeds: { primary: "#3b82f6", secondary: "#10b981", success: "#10b981", warning: "#f59e0b", danger: "#ef4444", info: "#0ea5e9" },
      chroma: 0.9, tableHeader: "navy", navActive: "emphasis",
    },
  },
};
