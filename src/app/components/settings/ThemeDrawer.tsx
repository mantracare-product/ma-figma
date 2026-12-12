import * as RadioGroup from "@radix-ui/react-radio-group";
import * as Tabs from "@radix-ui/react-tabs";
import { Check, Download, FileUp, Monitor, Moon, RotateCcw, Smartphone, Sun, Trash2, Upload, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle } from "../ui/sheet";
import { useMediaQuery } from "../../../hooks/useMediaQuery";
import { useTheme, type ThemePreference } from "../../context/ThemeContext";
import ThemePreviewApp from "./ThemePreviewApp";
import { getPreset, presetModes } from "../../../theme/presets";
import { lockedMode, previewTheme, startDraft, withPreset } from "../../../theme/draft";
import { PRIMARY_SWATCHES, SECONDARY_SWATCHES, adjustedForReadability } from "../../../theme/customize";
import { DEFAULT_CONFIG, exportConfig, importConfig, normalizeHex, type BackgroundConfig, type BackgroundType, type ThemeConfig } from "../../../theme/config";
import { GRADIENTS, PATTERNS, backgroundCss, effectiveScrim, ACCEPTED_TYPES } from "../../../theme/background";
import { buildTokens } from "../../../theme/tokens";
import { THEME_DETAILS, modeBadge } from "./themeDetails";

export type DrawerTab = "overview" | "colours" | "background";

const actionBtn =
  "inline-flex min-h-11 sm:min-h-9 cursor-pointer items-center justify-center gap-2 rounded-xl border border-line bg-surface px-3.5 text-xs font-semibold text-fg-secondary hover:bg-surface-muted disabled:cursor-default disabled:opacity-50";
const segment =
  "inline-flex min-h-11 sm:min-h-8 cursor-pointer items-center gap-1.5 rounded-full px-3 text-xs font-medium text-fg-muted data-[state=checked]:bg-surface data-[state=checked]:font-semibold data-[state=checked]:text-fg data-[state=checked]:shadow-xs disabled:cursor-not-allowed disabled:line-through";

const MODES = [["light", "Light", Sun], ["dark", "Dark", Moon], ["system", "System", Monitor]] as const;
const SWATCH_NAMES = [["canvas", "Canvas"], ["surface", "Surface"], ["primary", "Primary"], ["secondary", "Secondary"], ["success-solid", "Success"], ["danger-solid", "Danger"]] as const;

function ColorField({ which, label, draft, current, swatches, mode, onChange }: {
  which: "primary" | "secondary"; label: string; draft: ThemeConfig; current: string; swatches: string[]; mode: "light" | "dark";
  onChange: (hex: string | undefined) => void;
}) {
  const value = draft[which];
  const [text, setText] = useState<string | null>(null);
  const invalid = text !== null && text !== "" && !normalizeHex(text);
  const id = `theme-${which}`;
  return (
    <div>
      <label htmlFor={id} className="text-xs font-semibold text-fg-secondary">{label}</label>
      <div className="mt-1.5 flex flex-wrap items-center gap-2">
        <input type="color" aria-label={`${label} colour picker`} value={value ?? current} onChange={(e) => { setText(null); onChange(e.target.value); }}
          className="h-11 w-11 shrink-0 cursor-pointer rounded-lg border border-line bg-surface p-1 sm:h-9 sm:w-9" />
        <input id={id} type="text" spellCheck={false} maxLength={7} value={text ?? value ?? current} aria-invalid={invalid} onBlur={() => setText(null)}
          onChange={(e) => {
            setText(e.target.value);
            const hex = normalizeHex(e.target.value.startsWith("#") ? e.target.value : `#${e.target.value}`);
            if (hex && e.target.value.replace("#", "").length === 6) onChange(hex);
          }}
          className="h-11 w-28 rounded-lg border border-line bg-surface px-2.5 font-mono text-xs text-fg sm:h-9" />
        <button type="button" className={actionBtn} disabled={!value} onClick={() => { setText(null); onChange(undefined); }}>Reset to preset</button>
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {swatches.map((hex) => (
          <button key={hex} type="button" aria-label={`Use ${hex}`} aria-pressed={value === hex} onClick={() => { setText(null); onChange(hex); }}
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-line sm:h-7 sm:w-7" style={{ background: hex }}>
            {value === hex && <Check className="h-3.5 w-3.5 text-fg-on-emphasis" aria-hidden="true" />}
          </button>
        ))}
      </div>
      <p className="mt-1 min-h-4 text-xs" aria-live="polite">
        {invalid ? <span className="text-danger-fg">Enter a hex colour such as #1456f0.</span>
          : value && which === "primary" && adjustedForReadability(draft.preset, mode, value)
            ? <span className="text-fg-muted">Adjusted for readability where it is used as text.</span> : null}
      </p>
    </div>
  );
}

/** One theme: a scoped live preview and its options. Nothing changes in the app until "Apply theme". */
export default function ThemeDrawer({ presetId, initialTab, onClose }: { presetId: string; initialTab: DrawerTab; onClose: () => void }) {
  const theme = useTheme();
  const phone = useMediaQuery("(max-width: 639px)");
  const systemDark = useMediaQuery("(prefers-color-scheme: dark)");
  const [draft, setDraft] = useState<ThemeConfig>(() => startDraft(theme.config, presetId));
  const [tab, setTab] = useState<DrawerTab>(initialTab);
  const [bgTab, setBgTab] = useState<BackgroundType>(draft.background.type);
  const [showDrawer, setShowDrawer] = useState(false);
  const [narrow, setNarrow] = useState(false);
  /** A picked image stays in memory until the theme is applied. */
  const [picked, setPicked] = useState<{ file: File; url: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const importRef = useRef<HTMLInputElement>(null);
  useEffect(() => () => { if (picked) URL.revokeObjectURL(picked.url); }, [picked]);

  const preset = getPreset(draft.preset);
  const imageUrl = picked?.url ?? theme.imageUrl;
  const preview = useMemo(() => previewTheme(draft, systemDark, imageUrl), [draft, systemDark, imageUrl]);
  const tokens = useMemo(() => buildTokens(preset, preview.mode, draft), [preset, preview.mode, draft]);
  const locked = lockedMode(preset.id);
  const bg = draft.background;
  const scrim = effectiveScrim(bg, tokens);
  const details = THEME_DETAILS[preset.id];

  const isActive = getPreset(theme.config.preset).id === preset.id;
  const dirty = !!picked || JSON.stringify(draft) !== JSON.stringify(theme.config);

  const setBg = (patch: Partial<BackgroundConfig>) => setDraft((d) => ({ ...d, background: { ...d.background, ...patch } }));
  const apply = async () => {
    setBusy(true);
    try {
      if (picked && draft.background.type === "image") await theme.uploadImage(picked.file);
      theme.replaceConfig(draft);
      toast.success(`${preset.name} applied`);
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "That image could not be used.");
    } finally {
      setBusy(false);
    }
  };
  const reset = () => {
    if (theme.config.background.type === "image") theme.removeBackground();
    theme.replaceConfig(withPreset({ ...DEFAULT_CONFIG, mode: theme.config.mode }, preset.id));
    toast.success(`${preset.name} reset to its defaults`);
    onClose();
  };
  const doExport = () => {
    const url = URL.createObjectURL(new Blob([exportConfig(draft)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "mantraassist-theme.json";
    a.click();
    URL.revokeObjectURL(url);
  };
  const doImport = async (file: File | undefined) => {
    if (!file) return;
    const next = importConfig(await file.text());
    if (!next) { toast.error("That file is not a MantraAssist theme."); return; }
    setDraft(next);
    setBgTab(next.background.type);
  };

  const bgTabs: Array<[BackgroundType, string]> = [["none", "None"], ...(preset.glass ? ([["ambient", "Ambient"]] as Array<[BackgroundType, string]>) : []), ["color", "Colour"], ["gradient", "Gradient"], ["pattern", "Pattern"], ["image", "Image"]];

  return (
    <Sheet open onOpenChange={(open) => { if (!open) onClose(); }}>
      <SheetContent
        side={phone ? "bottom" : "right"}
        className={`[&>button:last-child]:hidden gap-0 ${phone ? "h-[96dvh] rounded-t-2xl pb-[env(safe-area-inset-bottom)]" : "w-full sm:max-w-[720px]"}`}
      >
        <div className="flex items-center gap-3 border-b border-line bg-surface px-4 py-2.5 sm:px-6">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <SheetTitle className="text-base font-bold text-fg" style={{ fontFamily: "Outfit, sans-serif" }}>{preset.name}</SheetTitle>
              <span className="rounded-full border border-line bg-surface-muted px-2 py-0.5 text-[10px] font-medium text-fg-muted">{modeBadge(preset)}</span>
              {isActive && (
                <span className="inline-flex items-center gap-1 rounded-full border border-success-border bg-success-bg px-2 py-0.5 text-[10px] font-semibold text-success-fg">
                  <span className="h-1.5 w-1.5 rounded-full bg-success-solid" />Active
                </span>
              )}
            </div>
            <SheetDescription className="truncate text-xs text-fg-muted">{preset.description}</SheetDescription>
          </div>
          <SheetClose aria-label="Close" className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl text-fg-muted hover:bg-surface-muted">
            <X className="size-4" aria-hidden="true" />
          </SheetClose>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="border-b border-line bg-surface-subtle px-4 py-3 sm:px-6">
            <div className="flex flex-wrap items-center gap-2">
              <RadioGroup.Root value={locked ?? draft.mode} onValueChange={(mode) => setDraft((d) => ({ ...d, mode: mode as ThemePreference }))} aria-label="Mode" className="inline-flex gap-1 rounded-full border border-line bg-surface-muted p-1">
                {MODES.map(([value, label, Icon]) => (
                  <RadioGroup.Item key={value} value={value} disabled={!!locked && value !== locked} className={segment}>
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />{label}
                  </RadioGroup.Item>
                ))}
              </RadioGroup.Root>
              <button type="button" aria-pressed={showDrawer} onClick={() => setShowDrawer((s) => !s)} className={`${actionBtn} ml-auto aria-pressed:border-primary-border aria-pressed:text-fg`}>Show drawer</button>
              <button type="button" aria-pressed={narrow} onClick={() => setNarrow((n) => !n)} className={`${actionBtn} aria-pressed:border-primary-border aria-pressed:text-fg`}>
                <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />Mobile
              </button>
            </div>
            {locked && <p className="mt-1.5 text-xs text-fg-muted">{preset.name} is a {locked}-only theme.</p>}
            <div className="mt-2.5 h-[200px] overflow-hidden rounded-xl border border-line sm:h-[300px]">
              <ThemePreviewApp theme={preview} drawer={showDrawer} narrow={narrow} />
            </div>
          </div>

          <Tabs.Root value={tab} onValueChange={(t) => setTab(t as DrawerTab)} className="px-4 sm:px-6">
            <Tabs.List aria-label="Theme options" className="flex gap-6 border-b border-line">
              {(["overview", "colours", "background"] as const).map((t) => (
                <Tabs.Trigger key={t} value={t} className="-mb-px min-h-11 cursor-pointer border-b-2 border-transparent text-xs font-semibold capitalize text-fg-muted hover:text-fg data-[state=active]:border-primary-border data-[state=active]:text-fg">{t}</Tabs.Trigger>
              ))}
            </Tabs.List>

            <Tabs.Content value="overview" className="space-y-4 py-4 text-xs text-fg-secondary">
              <dl className="space-y-3">
                <div><dt className="font-bold text-fg">Design intent</dt><dd className="mt-0.5">{details?.intent}</dd></div>
                <div><dt className="font-bold text-fg">Best for</dt><dd className="mt-0.5">{details?.bestFor}</dd></div>
                <div><dt className="font-bold text-fg">Modes</dt><dd className="mt-0.5">{presetModes(preset).map((m) => (m === "dark" ? "Dark" : "Light")).join(" and ")}</dd></div>
                {preset.glass && <div><dt className="font-bold text-fg">Glass</dt><dd className="mt-0.5">Panels are translucent; tables, forms and dialogs stay near-solid so text remains readable.</dd></div>}
              </dl>
              <div className="flex flex-wrap gap-3">
                {SWATCH_NAMES.map(([token, label]) => (
                  <div key={token} className="flex items-center gap-1.5">
                    <span className="h-6 w-6 rounded-full border border-line" style={{ background: tokens[token] }} />{label}
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" className={actionBtn} onClick={doExport}><Download className="h-4 w-4" aria-hidden="true" />Export theme</button>
                <input ref={importRef} type="file" accept="application/json,.json" className="sr-only" tabIndex={-1} aria-hidden="true"
                  onChange={(e) => { void doImport(e.target.files?.[0]); e.target.value = ""; }} />
                <button type="button" className={actionBtn} onClick={() => importRef.current?.click()}><FileUp className="h-4 w-4" aria-hidden="true" />Import theme</button>
              </div>
              <p className="text-fg-muted">Exports include colours and settings, never uploaded images.</p>
            </Tabs.Content>

            <Tabs.Content value="colours" className="space-y-4 py-4">
              <ColorField which="primary" label="Primary" draft={draft} current={tokens.primary} swatches={PRIMARY_SWATCHES} mode={preview.mode} onChange={(primary) => setDraft((d) => ({ ...d, primary }))} />
              <ColorField which="secondary" label="Secondary" draft={draft} current={tokens["brand-navy"]} swatches={SECONDARY_SWATCHES} mode={preview.mode} onChange={(secondary) => setDraft((d) => ({ ...d, secondary }))} />
            </Tabs.Content>

            <Tabs.Content value="background" className="space-y-3 py-4">
              <p className="text-xs text-fg-muted">Decorates the page behind your content. Tables, forms and dialogs always stay solid.</p>
              <div role="group" aria-label="Background type" className="flex flex-wrap gap-1.5">
                {bgTabs.map(([id, label]) => (
                  <button key={id} type="button" aria-pressed={bgTab === id}
                    onClick={() => { setBgTab(id); if (id === "none" || id === "ambient") setBg({ type: id, value: undefined }); }}
                    className={`${actionBtn} aria-pressed:border-primary-border aria-pressed:text-fg`}>{label}</button>
                ))}
              </div>
              {bgTab === "color" && (
                <label className="flex items-center gap-2 text-xs font-semibold text-fg-secondary">
                  <input type="color" value={bg.type === "color" && bg.value ? bg.value : tokens.canvas} onChange={(e) => setBg({ type: "color", value: e.target.value })}
                    className="h-11 w-16 cursor-pointer rounded-lg border border-line bg-surface p-1" />
                  Canvas colour
                </label>
              )}
              {(bgTab === "gradient" || bgTab === "pattern") && (
                <div className="grid grid-cols-3 gap-2">
                  {(bgTab === "gradient" ? GRADIENTS : PATTERNS).map((item) => (
                    <button key={item.id} type="button" aria-pressed={bg.type === bgTab && bg.value === item.id} onClick={() => setBg({ type: bgTab, value: item.id })}
                      className="cursor-pointer rounded-xl border border-line bg-surface p-1.5 text-xs font-semibold text-fg-secondary aria-pressed:ring-2 aria-pressed:ring-primary">
                      <span className="block h-12 rounded-lg border border-line-subtle" style={{ background: backgroundCss({ type: bgTab, value: item.id, blur: 0, dim: 0, glass: false }) ?? undefined }} />
                      <span className="mt-1 block">{item.name}</span>
                    </button>
                  ))}
                </div>
              )}
              {bgTab === "image" && (
                <div className="space-y-2">
                  {imageUrl && <img src={imageUrl} alt="Your background" className="h-24 w-full rounded-xl border border-line object-cover" />}
                  <input ref={fileRef} type="file" accept={ACCEPTED_TYPES.join(",")} className="sr-only" tabIndex={-1} aria-hidden="true"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) { setPicked({ file, url: URL.createObjectURL(file) }); setBg({ type: "image", value: undefined }); }
                      e.target.value = "";
                    }} />
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className={actionBtn} onClick={() => fileRef.current?.click()}><Upload className="h-4 w-4" aria-hidden="true" />Upload image</button>
                    {imageUrl && bg.type !== "image" && <button type="button" className={actionBtn} onClick={() => setBg({ type: "image", value: undefined })}>Use this image</button>}
                  </div>
                  <p className="text-xs text-fg-muted">PNG, JPG or WebP up to 5 MB. Kept in this browser only. Do not use images containing patient information.</p>
                </div>
              )}
              {bg.type !== "none" && bg.type !== "ambient" && (
                <div className="space-y-2">
                  {(["blur", "dim"] as const).map((key) => (
                    <label key={key} className="flex min-h-11 items-center gap-3 text-xs font-semibold text-fg-secondary">
                      <span className="w-10 capitalize">{key}</span>
                      <input type="range" min={0} max={key === "blur" ? 24 : 80} value={bg[key]} onChange={(e) => setBg({ [key]: Number(e.target.value) })} className="flex-1 accent-primary-600" />
                      <span className="w-12 text-right font-mono tabular-nums">{bg[key]}{key === "blur" ? "px" : "%"}</span>
                    </label>
                  ))}
                  {scrim > bg.dim / 100 && <p className="text-xs text-fg-muted">Softened to {Math.round(scrim * 100)}% to keep text readable.</p>}
                  <button type="button" className={actionBtn} onClick={() => { setPicked(null); setBg({ type: "none", value: undefined }); setBgTab("none"); }}>
                    <Trash2 className="h-4 w-4" aria-hidden="true" />Remove background
                  </button>
                </div>
              )}
              <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-xs font-semibold text-fg-secondary">
                <input type="checkbox" checked={bg.glass} onChange={(e) => setBg({ glass: e.target.checked })} className="h-4 w-4 accent-primary-600" />
                Glass effect on the sidebar and header (when a background is set)
              </label>
            </Tabs.Content>
          </Tabs.Root>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line bg-surface px-4 py-3 sm:px-6">
          {isActive && (
            <button type="button" className={`${actionBtn} mr-auto`} onClick={reset}><RotateCcw className="h-4 w-4" aria-hidden="true" />Reset customizations</button>
          )}
          <button type="button" className={actionBtn} onClick={onClose}>Cancel</button>
          <button type="button" onClick={() => void apply()} disabled={busy || (isActive && !dirty)}
            className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground shadow-xs hover:brightness-110 disabled:cursor-default disabled:bg-surface-muted disabled:text-fg-muted sm:min-h-9">
            {isActive && !dirty ? <><Check className="h-4 w-4" aria-hidden="true" />Applied</> : "Apply theme"}
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
