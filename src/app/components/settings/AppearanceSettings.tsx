import * as RadioGroupPrimitive from "@radix-ui/react-radio-group";
import { Sun, Moon, Monitor, Upload, Trash2, RotateCcw, Download, FileUp, Check } from "lucide-react";
import { useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useTheme, type ThemePreference } from "../../context/ThemeContext";
import ThemePreview from "./ThemePreview";
import { PRESETS, getPreset, effectiveMode, presetModes } from "../../../theme/presets";
import { buildTokens, sidebarTokens, type Mode, type PresetDefinition } from "../../../theme/tokens";
import { PRIMARY_SWATCHES, SECONDARY_SWATCHES, adjustedForReadability } from "../../../theme/customize";
import { exportConfig, importConfig, normalizeHex, type BackgroundType } from "../../../theme/config";
import { GRADIENTS, PATTERNS, backgroundCss, effectiveScrim, ACCEPTED_TYPES } from "../../../theme/background";

const card = "rounded-3xl border border-line bg-card p-4 shadow-xs sm:p-5";
const heading = "text-xs font-bold uppercase tracking-wider text-fg";
const help = "mt-1 text-xs text-fg-muted";
const actionBtn =
  "inline-flex min-h-11 sm:min-h-9 items-center justify-center gap-2 rounded-xl border border-line bg-surface px-3.5 text-xs font-semibold text-fg-secondary hover:bg-surface-muted cursor-pointer disabled:opacity-50 disabled:cursor-default";
const option =
  "min-h-11 cursor-pointer rounded-xl border border-line bg-surface text-left transition-colors hover:bg-surface-muted data-[state=checked]:border-primary data-[state=checked]:ring-2 data-[state=checked]:ring-primary";

const MODES: Array<{ value: ThemePreference; label: string; description: string; Icon: typeof Sun }> = [
  { value: "light", label: "Light", description: "Bright surfaces for well-lit rooms.", Icon: Sun },
  { value: "dark", label: "Dark", description: "Softer on the eyes in low light.", Icon: Moon },
  { value: "system", label: "System", description: "Match this device.", Icon: Monitor },
];

/** Sidebar + table + button, drawn entirely from CSS variables. */
function MiniMock({ large = false, sidebar, glass = false, chips = false }: { large?: boolean; sidebar?: CSSProperties; glass?: boolean; chips?: boolean }) {
  const v = (name: string) => `var(--${name})`;
  const row = large ? "h-5" : "h-2.5";
  return (
    <div aria-hidden="true" className={`flex w-full flex-col overflow-hidden ${large ? "h-48" : "h-24"}`} style={{ background: glass ? `radial-gradient(70% 70% at 0% 0%, ${v("glass-ambient-1")}, transparent 70%), radial-gradient(70% 70% at 100% 100%, ${v("glass-ambient-2")}, transparent 70%), ${v("canvas")}` : v("canvas") }}>
      <div className={`${large ? "h-7 px-2" : "h-4 px-1"} flex shrink-0 items-center gap-1.5`} style={{ ...sidebar, background: glass ? v("glass-bg") : v("sidebar-bg"), borderBottom: `1px solid ${v(glass ? "glass-border" : "line")}` }}>
        <div className="h-1.5 w-6 rounded-full" style={{ background: v("fg") }} />
        <div className="ml-auto h-1.5 w-1.5 rounded-full" style={{ background: v("fg-muted") }} />
        <div className={`${large ? "h-4 w-10" : "h-2 w-5"} rounded`} style={{ background: v("sidebar-item-active-bg") }} />
      </div>
      <div className="flex min-h-0 flex-1">
      <div className={`${large ? "w-24 p-2 gap-1.5" : "w-9 p-1 gap-1"} flex flex-col`} style={{ ...sidebar, background: glass ? v("glass-bg") : v("sidebar-bg"), borderRight: `1px solid ${v(glass ? "glass-border" : "line")}` }}>
        <div className={`${row} rounded-md`} style={{ background: v("sidebar-item-active-bg") }} />
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex items-center gap-1">
            <span className="h-1.5 w-1.5 shrink-0 rounded-[2px]" style={{ background: v("fg-muted") }} />
            <span className="h-1.5 flex-1 rounded-full" style={{ background: v("fg-faint") }} />
          </div>
        ))}
      </div>
      <div className={`${large ? "p-3 gap-2" : "p-1.5 gap-1"} flex flex-1 flex-col min-w-0`}>
        <div className="flex items-center justify-between gap-1">
          <div className="h-2 w-1/3 rounded-full" style={{ background: v("fg") }} />
          <div className={`${large ? "h-6 w-16 text-[10px]" : "h-3 w-8 text-[0px]"} flex items-center justify-center rounded-md font-semibold`} style={{ background: v("primary"), color: v("fg-on-primary") }}>Save</div>
        </div>
        {chips && (
          <div className="flex gap-1">
            {[1, 2, 3, 4].map((n) => <div key={n} className="h-2.5 flex-1 rounded-full" style={{ background: v(`kpi-tile-${n}`) }} />)}
          </div>
        )}
        <div className="overflow-hidden rounded-md" style={{ background: v(glass ? "glass-bg" : "surface"), border: `1px solid ${v(glass ? "glass-border" : "line")}` }}>
          <div className={row} style={{ background: `linear-gradient(to right, ${v("table-header-from")}, ${v("table-header-to")})` }} />
          {[0, 1, 2].map((i) => (
            <div key={i} className={`${row} flex items-center gap-2 px-1.5`} style={{ borderTop: `1px solid ${v("line-subtle")}`, background: i === 1 ? v("table-row-selected") : undefined }}>
              <div className="h-1 w-1/4 rounded-full" style={{ background: v("link") }} />
              <div className="h-1 w-1/3 rounded-full" style={{ background: v("fg-muted") }} />
              <div className="ml-auto h-1.5 w-5 rounded-full" style={{ background: v("success-solid") }} />
            </div>
          ))}
        </div>
      </div>
      </div>
    </div>
  );
}

const MOCK_VARS = ["header-bg", "canvas", "sidebar-bg", "line", "line-subtle", "sidebar-item-active-bg", "fg-faint", "fg", "primary", "fg-on-primary", "surface", "table-header-from", "table-header-to", "table-row-selected", "link", "fg-muted", "success-solid", "glass-bg", "glass-border", "glass-ambient-1", "glass-ambient-2", "kpi-tile-1", "kpi-tile-2", "kpi-tile-3", "kpi-tile-4"];

/** A preset's own variables, scoped to its preview card. */
function PresetPreview({ preset, mode }: { preset: PresetDefinition; mode: Mode }) {
  const { style, sidebar } = useMemo(() => {
    const shown = effectiveMode(preset, mode);
    const vars = (t: Record<string, string>) => Object.fromEntries(MOCK_VARS.map((n) => [`--${n}`, t[n]])) as CSSProperties;
    const panel = sidebarTokens(preset, shown);
    return { style: vars(buildTokens(preset, shown)), sidebar: panel ? vars(panel) : undefined };
  }, [preset, mode]);
  return (
    <div style={style} className="overflow-hidden rounded-lg border border-line">
      <MiniMock sidebar={sidebar} glass={preset.glass} chips={preset.id === "noir"} />
    </div>
  );
}

const FILTERS = [["all", "All"], ["light", "Light"], ["dark", "Dark"], ["both", "Light + Dark"]] as const;
type Filter = (typeof FILTERS)[number][0];
const supports = (p: PresetDefinition, f: Filter) => {
  const modes = presetModes(p);
  return f === "all" || (f === "both" ? modes.length === 2 : modes.includes(f));
};
const modeBadge = (p: PresetDefinition) => {
  const modes = presetModes(p);
  return modes.length === 2 ? "Light + Dark" : modes[0] === "dark" ? "Dark only" : "Light only";
};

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
    <div>
      <label htmlFor={id} className="text-xs font-semibold text-fg-secondary">{label}</label>
      <div className="mt-1.5 flex items-center gap-2">
        <input type="color" aria-label={`${label} colour picker`} value={value ?? current} onChange={(e) => { setDraft(null); setColor(which, e.target.value); }}
          className="h-11 w-11 shrink-0 cursor-pointer rounded-lg border border-line bg-surface p-1 sm:h-9 sm:w-9" />
        <input id={id} type="text" inputMode="text" spellCheck={false} maxLength={7} value={draft ?? value ?? current} aria-invalid={invalid}
          onChange={(e) => commit(e.target.value)} onBlur={() => setDraft(null)}
          className="h-11 w-28 rounded-lg border border-line bg-surface px-2.5 font-mono text-xs text-fg sm:h-9" />
        <button type="button" className={actionBtn} disabled={!value} onClick={() => { setDraft(null); setColor(which, undefined); }}>Reset to preset</button>
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {swatches.map((hex) => (
          <button key={hex} type="button" aria-label={`Use ${hex}`} aria-pressed={value === hex} onClick={() => { setDraft(null); setColor(which, hex); }}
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
 * Appearance: mode, theme preset, colours, canvas background, import/export. Applies instantly and is
 * stored only on this device. Used in Settings and in the profile-menu drawer (all roles).
 */
export default function AppearanceSettings({ compact = false }: { compact?: boolean }) {
  const theme = useTheme();
  const { config, resolvedTheme, imageUrl } = theme;
  const preset = getPreset(config.preset);
  const bg = config.background;
  const [tab, setTab] = useState<BackgroundType>(bg.type);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const importRef = useRef<HTMLInputElement>(null);
  const tokens = useMemo(() => buildTokens(preset, effectiveMode(preset, resolvedTheme), config), [preset, resolvedTheme, config]);
  const scrim = effectiveScrim(bg, tokens);
  const supported = presetModes(preset);
  /** The one mode of a single-mode preset: shown selected and locked. */
  const locked = supported.length === 1 ? supported[0] : null;
  const lockedNote = locked ? `${preset.name} is a ${locked}-only theme` : undefined;
  const [filter, setFilter] = useState<Filter>("all");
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
  const doExport = () => {
    const url = URL.createObjectURL(new Blob([exportConfig(config)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "mantraassist-theme.json";
    a.click();
    URL.revokeObjectURL(url);
  };
  const doImport = async (file: File | undefined) => {
    if (!file) return;
    const next = importConfig(await file.text());
    if (!next) { setMessage({ text: "That file is not a MantraAssist theme.", error: true }); return; }
    theme.replaceConfig(next);
    setTab(next.background.type);
    setMessage({ text: "Theme imported." });
  };

  const tabs: Array<[BackgroundType, string]> = [["none", "None"], ...(preset.glass ? ([["ambient", "Ambient"]] as Array<[BackgroundType, string]>) : []), ["color", "Colour"], ["gradient", "Gradient"], ["pattern", "Pattern"], ["image", "Image"]];
  const grid = compact ? "grid-cols-2" : "grid-cols-2 lg:grid-cols-3 xl:grid-cols-5";

  return (
    <div className="space-y-4">
      {!compact && (
        <div className="flex flex-col justify-between gap-4 pb-2 lg:flex-row lg:items-center">
          <div className="min-w-0">
            <h2 className="truncate text-2xl font-bold text-fg" style={{ fontFamily: "Outfit, sans-serif" }}>Appearance</h2>
            <p className="mt-0.5 text-xs text-fg-muted sm:text-sm">{preset.name} · {locked ? modeBadge(preset) : MODES.find((m) => m.value === config.mode)?.label} · saved on this device</p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2.5 self-start lg:self-auto">
            <div role="tablist" aria-label="Appearance view" className="inline-flex gap-1 rounded-full border border-line bg-surface-muted p-1">
              {(["settings", "preview"] as const).map((v) => (
                <button key={v} type="button" role="tab" aria-selected={view === v} onClick={() => setView(v)}
                  className={`min-h-11 cursor-pointer rounded-full px-4 text-xs capitalize sm:min-h-8 ${view === v ? "bg-surface font-semibold text-fg shadow-xs" : "font-medium text-fg-muted hover:text-fg"}`}
                  style={{ fontFamily: "Outfit, sans-serif" }}>{v}</button>
              ))}
            </div>
            <button type="button" onClick={reset} className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full bg-emphasis px-3.5 text-xs font-semibold text-fg-on-emphasis shadow-xs hover:bg-emphasis-soft-alt3 sm:min-h-9">
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />Reset all
            </button>
          </div>
        </div>
      )}

      {!compact && view === "preview" ? <ThemePreview /> : (<>
      <Section title="Mode" description={lockedNote ? `${lockedNote}.` : "Choose light, dark, or follow your device."}>
        <RadioGroupPrimitive.Root value={locked ?? config.mode} onValueChange={(v) => theme.setPreference(v as ThemePreference)} aria-label="Mode" className="grid grid-cols-3 gap-2">
          {MODES.map(({ value, label, description, Icon }) => (
            <RadioGroupPrimitive.Item key={value} value={value} disabled={!!locked && value !== locked} title={locked && value !== locked ? lockedNote : undefined}
              className={`${option} p-3 disabled:cursor-not-allowed disabled:border-dashed disabled:bg-surface-subtle disabled:hover:bg-surface-subtle`}>
              <span className={`flex items-center gap-2 text-sm font-semibold ${locked && value !== locked ? "text-fg-muted" : "text-fg"}`}><Icon className="h-4 w-4 shrink-0" aria-hidden="true" />{label}</span>
              {!compact && <span className="mt-0.5 hidden text-xs text-fg-muted sm:block">{description}</span>}
            </RadioGroupPrimitive.Item>
          ))}
        </RadioGroupPrimitive.Root>
      </Section>

      {compact && (
        <Section title="Preview">
          <div className="overflow-hidden rounded-xl border border-line"><MiniMock large /></div>
        </Section>
      )}

      <Section
        title="Theme"
        description="Each theme has its own surfaces, borders and accents."
        headerRight={
          <div
            role="group"
            aria-label="Filter themes by mode"
            className="inline-flex flex-wrap items-center gap-1 rounded-full border border-line bg-surface-muted p-1"
          >
            {FILTERS.map(([id, label]) => (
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
        <RadioGroupPrimitive.Root
          value={config.preset}
          onValueChange={(id) => {
            theme.setPreset(id);
            setTab(getPreset(id).glass ? "ambient" : bg.type === "ambient" ? "none" : bg.type);
          }}
          aria-label="Theme"
          className={`grid gap-3 ${grid}`}
        >
          {PRESETS.filter((p) => supports(p, filter)).map((p) => (
            <RadioGroupPrimitive.Item
              key={p.id}
              value={p.id}
              className="group flex flex-col cursor-pointer rounded-2xl border border-line bg-surface p-2.5 text-left transition-all hover:border-line-alt hover:bg-surface-subtle/50 data-[state=checked]:border-primary data-[state=checked]:ring-2 data-[state=checked]:ring-primary/25"
            >
              <div className="relative w-full">
                <PresetPreview preset={p} mode={resolvedTheme} />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-fg-on-primary opacity-0 shadow-xs transition-opacity group-data-[state=checked]:opacity-100"
                >
                  <Check className="h-3 w-3 stroke-[2.75]" />
                </span>
              </div>
              <div className="mt-2.5 flex flex-1 flex-col px-0.5">
                <div className="flex items-center justify-between gap-1.5">
                  <span className="truncate text-[13px] font-semibold text-fg leading-tight">
                    {p.name}
                  </span>
                  <span className="shrink-0 rounded-full border border-line bg-surface-muted px-2 py-0.5 text-[10px] font-medium text-fg-muted">
                    {modeBadge(p)}
                  </span>
                </div>
                <span className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-fg-muted">
                  {p.description}
                </span>
              </div>
            </RadioGroupPrimitive.Item>
          ))}
        </RadioGroupPrimitive.Root>
      </Section>

      <Section title="Colours" description="Primary colours buttons and links. Secondary colours the focal navigation and headers.">
        <div className={compact ? "space-y-3" : "grid gap-5 xl:grid-cols-2"}>
          <ColorField which="primary" label="Primary" value={config.primary} swatches={PRIMARY_SWATCHES} current={tokens.primary} />
          <ColorField which="secondary" label="Secondary" value={config.secondary} swatches={SECONDARY_SWATCHES} current={tokens["brand-navy"]} />
        </div>
      </Section>

      <Section title="Background" description="Decorates the page behind your content. Tables, forms, cards and dialogs always stay solid.">
        <div role="tablist" aria-label="Background type" className="flex flex-wrap gap-1.5">
          {tabs.map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id}
              onClick={() => { setTab(id); if (id === "none") theme.setBackground({ type: "none", value: undefined }); }}
              className={`${actionBtn} ${tab === id ? "ring-2 ring-primary" : ""}`}>{label}</button>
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
            <div className="grid grid-cols-3 gap-2">
              {(tab === "gradient" ? GRADIENTS : PATTERNS).map((item) => (
                <button key={item.id} type="button" aria-pressed={bg.type === tab && bg.value === item.id}
                  onClick={() => theme.setBackground({ type: tab, value: item.id })}
                  className="cursor-pointer rounded-xl border border-line bg-surface p-1.5 text-xs font-semibold text-fg-secondary aria-pressed:ring-2 aria-pressed:ring-primary">
                  <span className="block h-12 rounded-lg border border-line-subtle" style={{ background: backgroundCss({ type: tab, value: item.id, blur: 0, dim: 0, glass: false }) ?? undefined }} />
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
          <div className="mt-4 space-y-3">
            {(["blur", "dim"] as const).map((key) => (
              <label key={key} className="flex min-h-11 items-center gap-3 text-xs font-semibold text-fg-secondary">
                <span className="w-10 capitalize">{key}</span>
                <input type="range" min={0} max={key === "blur" ? 24 : 80} value={bg[key]} onChange={(e) => theme.setBackground({ [key]: Number(e.target.value) })} className="flex-1 accent-primary-600" />
                <span className="w-12 text-right font-mono tabular-nums">{bg[key]}{key === "blur" ? "px" : "%"}</span>
              </label>
            ))}
            {scrim > bg.dim / 100 && <p className="text-xs text-fg-muted">Softened to {Math.round(scrim * 100)}% to keep text readable.</p>}
            <button type="button" className={actionBtn} onClick={() => { theme.removeBackground(); setTab("none"); }}>
              <Trash2 className="h-4 w-4" aria-hidden="true" />Remove background
            </button>
          </div>
        )}
        <label className="mt-3 flex min-h-11 cursor-pointer items-center gap-2.5 text-xs font-semibold text-fg-secondary">
          <input type="checkbox" checked={bg.glass} onChange={(e) => theme.setBackground({ glass: e.target.checked })} className="h-4 w-4 accent-primary-600" />
          Glass effect on the sidebar and header (when a background is set)
        </label>
      </Section>

      <Section title={compact ? "Reset and share" : "Import and export"}>
        <div className="flex flex-wrap gap-2">
          {compact && (
            <button type="button" className={actionBtn} onClick={reset}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" />Reset all
            </button>
          )}
          <button type="button" className={actionBtn} onClick={doExport}><Download className="h-4 w-4" aria-hidden="true" />Export theme</button>
          <input ref={importRef} type="file" accept="application/json,.json" className="sr-only" tabIndex={-1} aria-hidden="true"
            onChange={(e) => { void doImport(e.target.files?.[0]); e.target.value = ""; }} />
          <button type="button" className={actionBtn} onClick={() => importRef.current?.click()}><FileUp className="h-4 w-4" aria-hidden="true" />Import theme</button>
        </div>
        <p className="mt-2 text-xs text-fg-muted">Exports include colours and settings, never uploaded images.</p>
      </Section>

      <p role="status" className={`min-h-4 text-xs ${message?.error ? "text-danger-fg" : "text-fg-muted"}`}>{message?.text}</p>
      </>)}
    </div>
  );
}
