import * as RadioGroupPrimitive from "@radix-ui/react-radio-group";
import { Sun, Moon, Monitor } from "lucide-react";
import type { CSSProperties } from "react";
import { useTheme, ThemePreference } from "../../context/ThemeContext";

type Swatch = { bg: string; surface: string; text: string; accent: string };

// Preview colours are literal on purpose: each swatch shows the theme it represents,
// regardless of the theme currently applied.
const LIGHT: Swatch = { bg: "#fafafa", surface: "#ffffff", text: "#475569", accent: "#1456f0" };
const DARK: Swatch = { bg: "#0f172a", surface: "#1e293b", text: "#cbd5e1", accent: "#3b82f6" };

const OPTIONS: Array<{
  value: ThemePreference;
  label: string;
  description: string;
  Icon: typeof Sun;
}> = [
  { value: "light", label: "Light", description: "Bright surfaces. Best in well-lit rooms.", Icon: Sun },
  { value: "dark", label: "Dark", description: "Softer on the eyes in low light.", Icon: Moon },
  { value: "system", label: "System", description: "Match this device's appearance setting.", Icon: Monitor },
];

function swatchVars(s: Swatch): CSSProperties {
  return {
    "--sw-bg": s.bg,
    "--sw-surface": s.surface,
    "--sw-text": s.text,
    "--sw-accent": s.accent,
  } as CSSProperties;
}

function MiniPreview({ swatch }: { swatch: Swatch }) {
  return (
    <div
      aria-hidden="true"
      data-theme-preview
      className="h-full w-full overflow-hidden"
      style={{ ...swatchVars(swatch), background: "var(--sw-bg)" }}
    >
      <div className="m-1.5 rounded-[4px] p-1.5" style={{ background: "var(--sw-surface)" }}>
        <div className="mb-1 h-1.5 w-8 rounded-full" style={{ background: "var(--sw-accent)" }} />
        <div className="mb-0.5 h-1 w-12 rounded-full opacity-70" style={{ background: "var(--sw-text)" }} />
        <div className="h-1 w-9 rounded-full opacity-50" style={{ background: "var(--sw-text)" }} />
      </div>
    </div>
  );
}

function Preview({ value }: { value: ThemePreference }) {
  return (
    <div className="relative h-14 w-24 shrink-0 overflow-hidden rounded-lg border border-border">
      {value === "system" ? (
        <>
          <div className="absolute inset-0" style={{ clipPath: "polygon(0 0, 100% 0, 0 100%)" }}>
            <MiniPreview swatch={LIGHT} />
          </div>
          <div className="absolute inset-0" style={{ clipPath: "polygon(100% 0, 100% 100%, 0 100%)" }}>
            <MiniPreview swatch={DARK} />
          </div>
        </>
      ) : (
        <MiniPreview swatch={value === "dark" ? DARK : LIGHT} />
      )}
    </div>
  );
}

/**
 * Appearance settings: Light / Dark / System. Applies instantly and persists (only the
 * preference string is stored, in localStorage). Works on phones: options stack full-width
 * with >= 44px touch targets.
 */
export default function AppearanceSettings() {
  const { preference, setPreference, resolvedTheme } = useTheme();

  return (
    <section
      aria-labelledby="appearance-heading"
      className="max-w-3xl rounded-2xl border border-border bg-card p-4 sm:p-6 shadow-xs"
    >
      <h2 id="appearance-heading" className="text-base font-bold text-foreground">
        Theme
      </h2>
      <p id="appearance-help" className="mt-1 text-sm text-muted-foreground">
        Choose how MantraAssist looks on this device. Changes apply immediately.
      </p>

      <RadioGroupPrimitive.Root
        value={preference}
        onValueChange={(v) => setPreference(v as ThemePreference)}
        aria-labelledby="appearance-heading"
        aria-describedby="appearance-help"
        className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3"
      >
        {OPTIONS.map(({ value, label, description, Icon }) => (
          <RadioGroupPrimitive.Item
            key={value}
            value={value}
            className="group flex min-h-[44px] w-full cursor-pointer flex-row items-center gap-3 rounded-xl border border-border bg-background p-3 text-left transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)] data-[state=checked]:border-primary data-[state=checked]:ring-2 data-[state=checked]:ring-primary sm:flex-col sm:items-stretch"
          >
            <Preview value={value} />
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {label}
                <span className="ml-auto hidden text-xs font-medium text-primary group-data-[state=checked]:inline">
                  Selected
                </span>
              </span>
              <span className="mt-0.5 block text-xs text-muted-foreground">{description}</span>
            </span>
          </RadioGroupPrimitive.Item>
        ))}
      </RadioGroupPrimitive.Root>

      <p className="mt-3 text-xs text-muted-foreground" aria-live="polite">
        {preference === "system"
          ? `Following your device: currently ${resolvedTheme}.`
          : `Using the ${resolvedTheme} theme.`}
      </p>
    </section>
  );
}
