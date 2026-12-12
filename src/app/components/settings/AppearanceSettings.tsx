import * as RadioGroupPrimitive from "@radix-ui/react-radio-group";
import { Sun, Moon, Monitor, Upload, Trash2, RotateCcw, Check } from "lucide-react";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { useTheme, type ThemePreference } from "../../context/ThemeContext";
import ThemePreview from "./ThemePreview";
import ThemeCarousel, { modeLabel, THEME_FILTERS, type ThemeFilter } from "./ThemeCarousel";
import type { TransferTab } from "./ThemeTransferDrawer";
import { getPreset, effectiveMode, presetModes } from "../../../theme/presets";
import { buildTokens } from "../../../theme/tokens";
import { PRIMARY_SWATCHES, SECONDARY_SWATCHES, adjustedForReadability } from "../../../theme/customize";
import { normalizeHex, type BackgroundType } from "../../../theme/config";
import { GRADIENTS, PATTERNS, backgroundCss, effectiveScrim, ACCEPTED_TYPES } from "../../../theme/background";

const card = "min-w-0 rounded-3xl border border-line bg-card p-4 shadow-xs sm:p-5";
const heading = "text-xs font-bold uppercase tracking-wider text-fg";
const help = "mt-1 text-xs text-fg-muted";
const actionBtn =
  "inline-flex min-h-11 sm:min-h-9 items-center justify-center gap-2 rounded-xl border border-line bg-surface px-3.5 text-xs font-semibold text-fg-secondary hover:bg-surface-muted cursor-pointer disabled:opacity-50 disabled:cursor-default";
const option =
  "min-h-11 cursor-pointer rounded-xl border border-line bg-surface text-left transition-colors hover:bg-surface-muted data-[state=checked]:border-transparent data-[state=checked]:ring-2 data-[state=checked]:ring-primary";

const MODES: Array<{ value: ThemePreference; label: string; description: string; Icon: typeof Sun }> = [
  { value: "light", label: "Light", description: "Bright surfaces for well-lit rooms.", Icon: Sun },
  { value: "dark", label: "Dark", description: "Softer on the eyes in low light.", Icon: Moon },
  { value: "system", label: "System", description: "Follows your device after you choose it.", Icon: Monitor },
];

function ColorField({ which, label, value, swatches, current }: { which: "primary" | "secondary"; label: string; value?: string; swatches: string[]; current: string }) {
  const { setColor, config, resolvedTheme } = useTheme();
  const [draft, setDraft] = useState<string | null>(null);
  const invalid = draft !== null && draft !== "" && !normalizeHex(draft);
  const commit = (text: string) => {
    setDraft(text);
    const hex = normalizeHex(text.startsWith("#") ? text : `#${text}`);
    if (hex && text.replace("#", "").length === 6) setColor(which, hex);
  };
  const id = `theme-${which}`;
  return (
    <div className="flex min-w-0 flex-col rounded-2xl border border-line bg-surface p-3.5">
      <label htmlFor={id} className="text-xs font-semibold text-fg-secondary">{label}</label>
      <div className="mt-1.5 flex flex-wrap items-center gap-2">
        <input type="color" aria-label={`${label} colour picker`} value={value ?? current} onChange={(e) => { setDraft(null); setColor(which, e.target.value); }}
          className="h-11 w-11 shrink-0 cursor-pointer rounded-lg border border-line bg-surface p-1 sm:h-9 sm:w-9" />
        <input id={id} type="text" inputMode="text" spellCheck={false} maxLength={7} value={draft ?? value ?? current} aria-invalid={invalid}
          onChange={(e) => commit(e.target.value)} onBlur={() => setDraft(null)}
          className="h-11 w-28 rounded-lg border border-line bg-surface px-2.5 font-mono text-xs text-fg sm:h-9" />
        <button type="button" className={actionBtn} disabled={!value} onClick={() => { setDraft(null); setColor(which, undefined); }}>Reset to preset</button>
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {swatches.map((hex) => (
          <button key={hex} type="button" data-allow-offtheme aria-label={`Use ${hex}`} aria-pressed={value === hex} onClick={() => { setDraft(null); setColor(which, hex); }}
            className="flex h-11 w-11 items-center justify-center rounded-full border border-line cursor-pointer sm:h-7 sm:w-7" style={{ background: hex }}>
            {value === hex && <Check className="h-3.5 w-3.5 text-fg-on-emphasis" aria-hidden="true" />}
          </button>
        ))}
      </div>
      <p className="mt-1 min-h-4 text-xs" aria-live="polite">
        {invalid ? <span className="text-danger-fg">Enter a hex colour such as #1456f0.</span>
          : value && which === "primary" && adjustedForReadability(config.preset, resolvedTheme, value)
            ? <span className="text-fg-muted">Adjusted for readability where it is used as text.</span> : null}
      </p>
    </div>
  );
}

function Section({ title, description, headerRight, className = "", children }: { title: string; description?: string; headerRight?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section aria-label={title} className={`${card} ${className}`}>
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h3 className={heading}>{title}</h3>
          {description && <p className={help}>{description}</p>}
        </div>
        {headerRight && <div className="shrink-0">{headerRight}</div>}
      </div>
      <div className="mt-3.5">{children}</div>
    </section>
  );
}

/**
 * Appearance: mode, themes, colours and canvas background, with theme import/export. Applies instantly
 * and is stored only on this device. Used in Settings and in the profile-menu drawer (all roles).
 * The drawer passes `onTransfer` so the file drawer does not open inside its own sheet.
 */
export default function AppearanceSettings({ compact = false, onTransfer }: { compact?: boolean; onTransfer?: (tab: TransferTab) => void }) {
  const theme = useTheme();
  const { config, resolvedTheme, imageUrl } = theme;
  const preset = getPreset(config.preset);
  const bg = config.background;
  const [tab, setTab] = useState<BackgroundType>(bg.type);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const tokens = useMemo(() => buildTokens(preset, effectiveMode(preset, resolvedTheme), config), [preset, resolvedTheme, config]);
  const scrim = effectiveScrim(bg, tokens);
  const supported = presetModes(preset);
  /** The one mode of a single-mode preset: shown selected and locked. */
  const locked = supported.length === 1 ? supported[0] : null;
  const lockedNote = locked ? `${preset.name} is a ${locked}-only theme` : undefined;
  const [filter, setFilter] = useState<ThemeFilter>("all");
  const themeName = theme.customThemes.find((c) => c.id === config.custom)?.theme.name ?? preset.name;
  const [view, setView] = useState<"settings" | "preview">("settings");
  const reset = () => { theme.resetTheme(); setTab("none"); setMessage({ text: "Theme reset." }); };

  const upload = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setMessage(null);
    try { await theme.uploadImage(file); setMessage({ text: "Background image saved on this device." }); }
    catch (e) { setMessage({ text: e instanceof Error ? e.message : "That image could not be used.", error: true }); }
    finally { setBusy(false); }
  };
  const tabs: Array<[BackgroundType, string]> = [["none", "None"], ...(preset.glass ? ([["ambient", "Ambient"]] as Array<[BackgroundType, string]>) : []), ["color", "Colour"], ["gradient", "Gradient"], ["pattern", "Pattern"], ["image", "Image"]];

  return (
    <div className="space-y-4">
      <div className={`flex flex-col justify-between gap-3 lg:flex-row lg:items-center ${compact ? "" : "pb-1"}`}>
        {!compact && (
          <div className="min-w-0">
            <h2 className="truncate text-2xl font-bold text-fg" style={{ fontFamily: "Outfit, sans-serif" }}>Appearance</h2>
            <p className="mt-0.5 text-xs text-fg-muted sm:text-sm">{themeName} · {locked ? modeLabel(preset) : MODES.find((m) => m.value === config.mode)?.label} · saved on this device</p>
          </div>
        )}
        <div className="flex shrink-0 flex-wrap items-center gap-2 self-start lg:self-auto">
          {!compact && (
            <div role="tablist" aria-label="Appearance view" className="inline-flex gap-1 rounded-full border border-line bg-surface-muted p-1">
              {(["settings", "preview"] as const).map((v) => (
                <button key={v} type="button" role="tab" aria-selected={view === v} onClick={() => setView(v)}
                  className={`min-h-11 cursor-pointer rounded-full px-4 text-xs capitalize sm:min-h-8 ${view === v ? "bg-surface font-semibold text-fg shadow-xs" : "font-medium text-fg-secondary hover:text-fg"}`}
                  style={{ fontFamily: "Outfit, sans-serif" }}>{v}</button>
              ))}
            </div>
          )}
          <button type="button" onClick={reset} aria-label="Reset all" className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-emphasis px-3.5 text-xs font-semibold text-fg-on-emphasis shadow-xs hover:bg-emphasis-soft-alt3 sm:min-h-9">
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /><span className="hidden sm:inline">Reset all</span>
          </button>
        </div>
      </div>

      {!compact && view === "preview" ? <ThemePreview /> : (<>
      <Section title="Mode" description={lockedNote ? `${lockedNote}.` : undefined}>
        <RadioGroupPrimitive.Root value={locked ?? config.mode} onValueChange={(v) => theme.setPreference(v as ThemePreference)} aria-label="Mode" className="grid grid-cols-3 gap-2">
          {MODES.map(({ value, label, description, Icon }) => (
            <RadioGroupPrimitive.Item key={value} value={value} disabled={!!locked && value !== locked} title={locked && value !== locked ? lockedNote : undefined}
              className={`${option} px-3 py-2 disabled:cursor-not-allowed disabled:border-dashed disabled:bg-surface-subtle disabled:hover:bg-surface-subtle`}>
              <span className={`flex items-center gap-2 text-sm font-semibold ${locked && value !== locked ? "text-fg-muted" : "text-fg"}`}><Icon className="h-4 w-4 shrink-0" aria-hidden="true" />{label}</span>
              {!compact && <span className="mt-0.5 block text-[11px] leading-snug text-fg-muted sm:text-xs">{description}</span>}
            </RadioGroupPrimitive.Item>
          ))}
        </RadioGroupPrimitive.Root>
      </Section>

      <Section
        title="Themes"
        description="Each theme has its own surfaces, borders and accents."
        headerRight={
          <div
            role="group"
            aria-label="Filter themes by mode"
            className="inline-flex flex-wrap items-center gap-1 rounded-full border border-line bg-surface-muted p-1"
          >
            {THEME_FILTERS.map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={filter === id}
                onClick={() => setFilter(id)}
                className={`min-h-8 sm:min-h-7 cursor-pointer rounded-full px-3 text-xs font-semibold transition-colors ${
                  filter === id
                    ? "bg-surface text-fg shadow-xs"
                    : "text-fg-muted hover:text-fg"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        }
      >
        <ThemeCarousel
          filter={filter}
          onPick={(id) => setTab(getPreset(id).glass ? "ambient" : bg.type === "ambient" ? "none" : bg.type)}
        />
      </Section>

      <Section title="Colours" description="Primary colours buttons and links. Secondary colours the focal navigation and headers.">
        <div className={compact ? "space-y-3" : "grid items-stretch gap-3 lg:grid-cols-2"}>
          <ColorField which="primary" label="Primary" value={config.primary} swatches={PRIMARY_SWATCHES} current={tokens.primary} />
          <ColorField which="secondary" label="Secondary" value={config.secondary} swatches={SECONDARY_SWATCHES} current={tokens["brand-navy"]} />
        </div>
      </Section>

      <Section title="Background" description="Tables, forms, cards and dialogs always stay solid.">
        <div role="tablist" aria-label="Background type" className="flex flex-wrap gap-1.5">
          {tabs.map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id}
              onClick={() => { setTab(id); if (id === "none") theme.setBackground({ type: "none", value: undefined }); }}
              className={`${actionBtn} ${tab === id ? "border-transparent ring-2 ring-primary" : ""}`}>{label}</button>
          ))}
        </div>

        <div className="mt-3">
          {tab === "color" && (
            <label className="flex items-center gap-2 text-xs font-semibold text-fg-secondary">
              <input type="color" value={bg.type === "color" && bg.value ? bg.value : tokens.canvas} onChange={(e) => theme.setBackground({ type: "color", value: e.target.value })}
                className="h-11 w-16 cursor-pointer rounded-lg border border-line bg-surface p-1" />
              Canvas colour
            </label>
          )}
          {(tab === "gradient" || tab === "pattern") && (
            <div className={`grid gap-2 ${compact ? "grid-cols-3" : "grid-cols-3 sm:grid-cols-4 lg:grid-cols-6"}`}>
              {(tab === "gradient" ? GRADIENTS : PATTERNS).map((item) => (
                <button key={item.id} type="button" aria-pressed={bg.type === tab && bg.value === item.id}
                  onClick={() => theme.setBackground({ type: tab, value: item.id })}
                  className="cursor-pointer rounded-xl border border-line bg-surface p-1.5 text-xs font-semibold text-fg-secondary aria-pressed:border-transparent aria-pressed:ring-2 aria-pressed:ring-primary">
                  <span className="block h-10 rounded-lg border border-line-subtle" style={{ background: backgroundCss({ type: tab, value: item.id, blur: 0, dim: 0 }) ?? undefined }} />
                  <span className="mt-1 block">{item.name}</span>
                </button>
              ))}
            </div>
          )}
          {tab === "image" && (
            <div className="space-y-2">
              {bg.type === "image" && imageUrl && <img src={imageUrl} alt="Your background" className="h-28 w-full rounded-xl border border-line object-cover" />}
              <input ref={fileRef} type="file" accept={ACCEPTED_TYPES.join(",")} className="sr-only" tabIndex={-1} aria-hidden="true"
                onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ""; }} />
              <button type="button" className={actionBtn} disabled={busy} onClick={() => fileRef.current?.click()}>
                <Upload className="h-4 w-4" aria-hidden="true" />{busy ? "Processing…" : "Upload image"}
              </button>
              <p className="text-xs text-fg-muted">PNG, JPG or WebP up to 5 MB. Kept in this browser only. Do not use images containing patient information.</p>
            </div>
          )}
        </div>

        {bg.type !== "none" && bg.type !== "ambient" && (
          <div className="mt-3 space-y-3">
            <div className={compact ? "space-y-3" : "grid gap-3 sm:grid-cols-2"}>
              {(["blur", "dim"] as const).map((key) => (
                <label key={key} className="flex min-h-11 items-center gap-3 rounded-2xl border border-line bg-surface px-3.5 py-2.5 text-xs font-semibold text-fg-secondary">
                  <span className="w-9 capitalize">{key}</span>
                  <input type="range" min={0} max={key === "blur" ? 24 : 80} value={bg[key]} onChange={(e) => theme.setBackground({ [key]: Number(e.target.value) })} className="min-w-0 flex-1 accent-primary-600" />
                  <span className="w-11 text-right font-mono tabular-nums">{bg[key]}{key === "blur" ? "px" : "%"}</span>
                </label>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-fg-muted">{scrim > bg.dim / 100 ? `Softened to ${Math.round(scrim * 100)}% to keep text readable.` : ""}</p>
              <button type="button" className={actionBtn} onClick={() => { theme.removeBackground(); setTab("none"); }}>
                <Trash2 className="h-4 w-4" aria-hidden="true" />Remove background
              </button>
            </div>
          </div>
        )}
      </Section>

      <p role="status" className={`min-h-4 text-xs ${message?.error ? "text-danger-fg" : "text-fg-muted"}`}>{message?.text}</p>
      </>)}
    </div>
  );
}
