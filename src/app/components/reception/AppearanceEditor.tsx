/**
 * AppearanceEditor.tsx
 *
 * Avatar, theme, background and accent for one kiosk terminal. Cards and
 * selected states follow the MantraAssist Appearance page. The preview is the
 * real /reception page in an iframe, with camera, voice and the live avatar off,
 * fed the unsaved draft by postMessage.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import * as RadioGroup from "@radix-ui/react-radio-group";
import { useBlocker } from "react-router";
import { toast } from "sonner";
import { AlertCircle, Check, ImageOff, ImageUp, Loader2, Maximize2, RotateCcw, X } from "lucide-react";
import { SELECTABLE_AVATARS } from "../../../config/avatars";
import {
  BUILT_IN_APPEARANCE,
  THEMES,
  THEME_IDS,
  normalizeAppearance,
  validateAppearance,
  type KioskAppearance,
  type ThemeId,
} from "../../../config/receptionAppearance";
import {
  BACKGROUNDS,
  BACKGROUND_CATEGORIES,
  findBackground,
  type BackgroundCategory,
} from "../../../config/receptionBackgrounds";
import { readBackgroundImage, storeBackgroundImage } from "../../../reception/lib/appearance/backgroundImages";
import {
  PREVIEW_MESSAGE,
  PREVIEW_READY_MESSAGE,
  type PreviewView,
} from "../../../reception/lib/appearance/useKioskAppearance";

interface Props {
  orgId: string;
  terminalId: string;
  terminalName: string;
  locationLabel: string;
  /** Whatever is stored, possibly missing or in the old format. */
  saved: unknown;
  onSave: (appearance: KioskAppearance) => void;
  onDirtyChange: (dirty: boolean) => void;
}

const PREVIEW_WIDTH = 1280;
const PREVIEW_HEIGHT = 720;
const TABLET_WIDTH = 768;
const TABLET_HEIGHT = 1024;
const ACCENTS = ["#2b6cf6", "#8ab4ff", "#d4b04a", "#1f8f86", "#7c3aed", "#be185d"];

const heading = "text-xs font-bold uppercase tracking-wider text-fg";
const help = "mt-1 text-xs text-fg-muted";
const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
const actionBtn = `inline-flex min-h-11 sm:min-h-9 items-center justify-center gap-2 rounded-xl border border-line bg-surface px-3.5 text-xs font-semibold text-fg-secondary hover:bg-surface-muted cursor-pointer disabled:opacity-50 disabled:cursor-default ${focusRing}`;
const card = `group relative flex cursor-pointer flex-col rounded-2xl border border-line bg-surface p-2 text-left transition-[translate,box-shadow] hover:shadow-md motion-safe:hover:-translate-y-0.5 data-[state=checked]:border-transparent data-[state=checked]:ring-2 data-[state=checked]:ring-primary ${focusRing}`;
const panelCard = "min-w-0 rounded-3xl border border-line bg-card p-4 shadow-xs sm:p-5";
const chip = `min-h-11 sm:min-h-8 cursor-pointer rounded-full px-3 text-xs font-semibold text-fg-secondary hover:text-fg aria-pressed:bg-surface aria-pressed:text-fg aria-pressed:shadow-xs ${focusRing}`;

function SelectedMark() {
  return (
    <RadioGroup.Indicator className="absolute right-3 top-3 flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[11px] font-semibold text-fg-on-primary shadow-sm">
      <Check className="size-3" aria-hidden="true" />Active
    </RadioGroup.Indicator>
  );
}

/** A lazy picture that turns into a neutral placeholder when the file is missing. */
function Thumb({ src, color, name, quiet }: { src: string; color: string; name: string; quiet?: boolean }) {
  const [missing, setMissing] = useState(false);
  return (
    <span className={`relative block aspect-video w-full overflow-hidden rounded-xl`} style={{ background: color }}>
      {missing && quiet ? null : missing ? (
        <span className="absolute inset-0 flex items-center justify-center gap-1 bg-surface-muted px-1 text-center text-[11px] font-medium text-fg-muted">
          <ImageOff className="size-3.5 shrink-0" aria-hidden="true" />Not added
        </span>
      ) : (
        <img
          src={src}
          alt=""
          loading="lazy"
          className="absolute inset-0 size-full object-cover"
          onError={() => {
            console.warn(`[kiosk] Missing background file for "${name}": ${src}`);
            setMissing(true);
          }}
        />
      )}
    </span>
  );
}

/** A small picture of the theme's panels over its default wall. */
function ThemeMock({ id }: { id: ThemeId }) {
  const theme = THEMES[id];
  const wall = findBackground(theme.backgroundId)!;
  const panel = {
    background: theme.panel,
    border: `1px solid ${theme.border}`,
    opacity: theme.sheen ? 0.55 : theme.alpha,
  };
  return (
    <span className="relative block" aria-hidden="true">
      <Thumb src={wall.thumb} color={wall.color} name={wall.name} quiet />
      {[0, 1].map((side) => (
        <span
          key={side}
          className="absolute top-[24%] h-3 w-7"
          style={{ ...panel, [side ? "right" : "left"]: "7%", borderRadius: theme.radius / 6 }}
        />
      ))}
      <span
        className="absolute bottom-[8%] left-1/2 flex h-3.5 w-3/5 -translate-x-1/2 items-center gap-1 px-1"
        style={{ ...panel, borderRadius: theme.radius / 4 }}
      >
        <span className="size-2 rounded-full" style={{ background: theme.accent }} />
        <span className="h-0.5 flex-1 rounded-full" style={{ background: theme.text }} />
      </span>
    </span>
  );
}

function Slider(props: {
  name: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format: (value: number) => string;
  onChange: (value: number) => void;
}) {
  return (
    <label className="flex min-h-11 items-center gap-3 rounded-2xl border border-line bg-surface px-3.5 py-2 text-xs font-semibold text-fg-secondary">
      <span className="w-20 shrink-0">{props.name}</span>
      <input
        type="range"
        min={props.min}
        max={props.max}
        step={props.step}
        value={props.value}
        onChange={(e) => props.onChange(Number(e.target.value))}
        className="min-w-0 flex-1 accent-primary-600"
      />
      <span className="w-11 text-right font-mono tabular-nums">{props.format(props.value)}</span>
    </label>
  );
}

/** The kiosk in an iframe. `fill` shows it at real size, otherwise scaled to the column. */
function Preview(props: {
  orgId: string;
  terminalId: string;
  appearance: KioskAppearance;
  view: PreviewView;
  /** A portrait tablet instead of a landscape screen. */
  tablet?: boolean;
  fill?: boolean;
}) {
  const width = props.tablet ? TABLET_WIDTH : PREVIEW_WIDTH;
  const height = props.tablet ? TABLET_HEIGHT : PREVIEW_HEIGHT;
  const name = props.tablet ? `Tablet ${props.view === "home" ? "home" : "task"} preview` : "Kiosk preview";
  const frame = useRef<HTMLIFrameElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [slow, setSlow] = useState(false);
  const [scale, setScale] = useState(0.4);
  const latest = useRef({ appearance: props.appearance, view: props.view });
  latest.current = { appearance: props.appearance, view: props.view };

  const send = useCallback(() => {
    frame.current?.contentWindow?.postMessage(
      { type: PREVIEW_MESSAGE, ...latest.current },
      window.location.origin
    );
  }, []);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== frame.current?.contentWindow || event.data?.type !== PREVIEW_READY_MESSAGE) return;
      setReady(true);
      send();
    };
    window.addEventListener("message", onMessage);
    const timer = setTimeout(() => setSlow(true), 20_000);
    return () => {
      window.removeEventListener("message", onMessage);
      clearTimeout(timer);
    };
  }, [send]);

  useEffect(send, [props.appearance, props.view, send]);

  useEffect(() => {
    const element = box.current;
    if (!element || props.fill) return;
    const observer = new ResizeObserver(([entry]) => setScale(entry.contentRect.width / width));
    observer.observe(element);
    return () => observer.disconnect();
  }, [props.fill, width]);

  const query = new URLSearchParams({ preview: "1", org: props.orgId, terminal: props.terminalId });

  return (
    <div
      ref={box}
      className={`relative w-full overflow-hidden bg-surface-muted ${props.fill ? "h-full" : "rounded-2xl border-[6px] border-emphasis"}`}
      style={props.fill ? undefined : { height: height * scale + 12 }}
    >
      <iframe
        ref={frame}
        title={props.fill ? `Full screen ${name.toLowerCase()}` : name}
        src={`/reception?${query.toString()}`}
        tabIndex={-1}
        className={props.fill ? "size-full" : "pointer-events-none absolute left-0 top-0 origin-top-left"}
        style={props.fill ? undefined : { width, height, transform: `scale(${scale})` }}
      />
      {!ready && (
        <div className="absolute inset-0 flex items-center justify-center gap-2 bg-surface-muted text-xs font-semibold text-fg-muted">
          {slow ? (
            <>
              <AlertCircle className="size-4" /> The preview did not load. Saving still works.
            </>
          ) : (
            <>
              <Loader2 className="size-4 animate-spin" /> Loading preview…
            </>
          )}
        </div>
      )}
    </div>
  );
}

/** The settings keep no server copy, so an unreachable route only skips the second check. */
async function serverCheck(appearance: KioskAppearance): Promise<string | null> {
  try {
    const response = await fetch("/api/appearance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ appearance }),
      signal: AbortSignal.timeout(5000),
    });
    if (response.status !== 400) return null;
    return ((await response.json()) as { error?: string }).error ?? "The appearance was rejected.";
  } catch {
    return null;
  }
}

export default function AppearanceEditor({
  orgId,
  terminalId,
  terminalName,
  locationLabel,
  saved,
  onSave,
  onDirtyChange,
}: Props) {
  const stored = useMemo(() => normalizeAppearance(saved), [saved]);
  /** Something was saved that this version cannot use as it is. */
  const outdated = saved !== undefined && validateAppearance(saved).ok === false;

  const [draft, setDraft] = useState<KioskAppearance>(stored);
  const [busy, setBusy] = useState<"saving" | "uploading" | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [category, setCategory] = useState<BackgroundCategory | "all">("all");
  const [fullScreen, setFullScreen] = useState(false);
  const [view, setView] = useState<PreviewView | "tablet">("home");
  const [hexDraft, setHexDraft] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const dirty = JSON.stringify(draft) !== JSON.stringify(stored);

  useEffect(() => {
    onDirtyChange(dirty);
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, onDirtyChange]);
  useEffect(() => () => onDirtyChange(false), [onDirtyChange]);

  // Moving to another page inside the app asks first too.
  const blocker = useBlocker(dirty);
  useEffect(() => {
    if (blocker.state !== "blocked") return;
    if (window.confirm("Discard the unsaved appearance changes?")) blocker.proceed();
    else blocker.reset();
  }, [blocker]);

  const change = (patch: Partial<KioskAppearance>) =>
    setDraft((previous) => {
      const next = { ...previous, ...patch };
      // `undefined` means "not set": keep the stored object free of such keys.
      (Object.keys(next) as (keyof KioskAppearance)[]).forEach((key) => next[key] === undefined && delete next[key]);
      return next;
    });

  const theme = THEMES[draft.themeId];
  const uploaded = draft.backgroundId.startsWith("kiosk-image:") ? draft.backgroundId : null;
  const uploadedData = useMemo(() => (uploaded ? readBackgroundImage(orgId, uploaded) : null), [orgId, uploaded]);
  const shown = BACKGROUNDS.filter((item) => category === "all" || item.category === category);
  const hexInvalid = hexDraft !== null && !/^#?[0-9a-fA-F]{6}$/.test(hexDraft);

  // Choosing a theme brings its picture and accent; both can be changed after.
  const pickTheme = (id: ThemeId) =>
    change({
      themeId: id,
      backgroundId: THEMES[id].backgroundId,
      backgroundTone: undefined,
      blur: undefined,
      dim: undefined,
      accent: THEMES[id].accent,
    });
  const typeAccent = (text: string) => {
    setHexDraft(text);
    if (/^#?[0-9a-fA-F]{6}$/.test(text)) change({ accent: `#${text.replace("#", "").toLowerCase()}` });
  };

  const upload = async (file: File | undefined) => {
    if (!file) return;
    setBusy("uploading");
    setUploadError(null);
    try {
      const image = await storeBackgroundImage(orgId, file);
      change({ backgroundId: image.ref, backgroundTone: image.tone });
      if (!image.widescreen) toast.warning("This image is not 16:9, so its edges will be cropped on the kiosk.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Upload failed.";
      setUploadError(message);
      toast.error(message);
    } finally {
      setBusy(null);
    }
  };

  const save = async () => {
    setBusy("saving");
    try {
      const result = validateAppearance(draft);
      if (result.ok === false) return void toast.error(result.error);
      const rejected = await serverCheck(result.value);
      if (rejected) return void toast.error(rejected);
      onSave(result.value);
      setDraft(result.value);
      toast.success("Appearance saved");
    } catch (error) {
      console.error("Failed to save appearance:", error);
      toast.error("Failed to save the appearance");
    } finally {
      setBusy(null);
    }
  };

  const isBuiltIn = JSON.stringify(draft) === JSON.stringify(BUILT_IN_APPEARANCE);

  return (
    <div className="space-y-4 border-t border-line pt-4">
      {outdated && (
        <p role="status" className="flex items-center gap-2 rounded-xl bg-surface-muted px-3 py-2 text-xs font-medium text-fg-secondary">
          <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
          This terminal had settings from an older version. Parts that no longer exist show the default.
        </p>
      )}

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,680px)_minmax(360px,1fr)]">
        <div className="order-2 min-w-0 space-y-4 xl:order-1">
          <section aria-label="Avatar" className={panelCard}>
            <h4 className={heading}>Avatar</h4>
            <p className={help}>Who greets visitors at this terminal.</p>
            {SELECTABLE_AVATARS.length === 0 ? (
              <p className={help}>No avatars are configured.</p>
            ) : (
              <RadioGroup.Root
                value={draft.avatarId}
                onValueChange={(avatarId) => change({ avatarId })}
                aria-label="Avatar"
                className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4"
              >
                {SELECTABLE_AVATARS.map((option) => (
                  <RadioGroup.Item key={option.id} value={option.id} className={card}>
                    <img src={option.thumbnail} alt="" loading="lazy" className="aspect-square w-full rounded-xl bg-surface-muted object-cover" />
                    <span className="mt-2 px-1 text-sm font-bold text-fg" style={{ fontFamily: "Outfit, sans-serif" }}>{option.name}</span>
                    {!option.keyed && <span className="px-1 text-[11px] text-fg-muted">Keeps its own background</span>}
                    <SelectedMark />
                  </RadioGroup.Item>
                ))}
              </RadioGroup.Root>
            )}
          </section>

          <section aria-label="Look" className={`${panelCard} divide-y divide-line`}>
            <div className="pb-5">
              <h4 className={heading}>Theme</h4>
              <p className={help}>Sets the panels, and starts you on its own background and colour.</p>
              <RadioGroup.Root
                value={draft.themeId}
                onValueChange={(id) => pickTheme(id as ThemeId)}
                aria-label="Theme"
                className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4"
              >
                {THEME_IDS.map((id) => (
                  <RadioGroup.Item key={id} value={id} className={card}>
                    <ThemeMock id={id} />
                    <span className="mt-2 px-0.5 text-xs font-bold text-fg" style={{ fontFamily: "Outfit, sans-serif" }}>{THEMES[id].label}</span>
                    <span className="px-0.5 text-[11px] leading-snug text-fg-muted">{THEMES[id].description}</span>
                    <SelectedMark />
                  </RadioGroup.Item>
                ))}
              </RadioGroup.Root>
            </div>

            <div className="py-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className={heading}>Background</h4>
                <div role="group" aria-label="Filter backgrounds" className="inline-flex flex-wrap gap-0.5 rounded-full border border-line bg-surface-muted p-1">
                  {[{ id: "all" as const, label: "All" }, ...BACKGROUND_CATEGORIES].map((item) => (
                    <button key={item.id} type="button" aria-pressed={category === item.id} onClick={() => setCategory(item.id)} className={chip}>
                      {item.label}
                    </button>
                  ))}
                </div>
                <button type="button" className={actionBtn} disabled={busy !== null} onClick={() => fileRef.current?.click()}>
                  {busy === "uploading" ? <Loader2 className="size-4 animate-spin" /> : <ImageUp className="size-4" aria-hidden="true" />}
                  {busy === "uploading" ? "Processing…" : "+ Upload"}
                </button>
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                tabIndex={-1}
                aria-label="Background image file"
                onChange={(e) => {
                  void upload(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
              <p className={help}>Uploads: JPG, PNG or WEBP up to 3 MB, ideally 16:9, kept in this browser. No patient information.</p>
              {uploadError && <p role="alert" className="mt-1 text-xs font-semibold text-danger-fg">{uploadError}</p>}
              <RadioGroup.Root
                value={draft.backgroundId}
                onValueChange={(id) =>
                  change({ backgroundId: id, backgroundTone: id === uploaded ? draft.backgroundTone : undefined })
                }
                aria-label="Background"
                className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4"
              >
                {uploaded && (
                  <RadioGroup.Item value={uploaded} className={card}>
                    <Thumb key={uploaded} src={uploadedData ?? ""} color="transparent" name="Your image" />
                    <span className="mt-1.5 px-0.5 text-[11px] font-semibold text-fg">Your image</span>
                    <SelectedMark />
                  </RadioGroup.Item>
                )}
                {shown.map((item) => (
                  <RadioGroup.Item key={item.id} value={item.id} className={card}>
                    <Thumb src={item.thumb} color={item.color} name={item.name} />
                    <span className="mt-1.5 px-0.5 text-[11px] font-semibold text-fg">{item.name}</span>
                    <SelectedMark />
                  </RadioGroup.Item>
                ))}
              </RadioGroup.Root>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <Slider name="Blur" min={0} max={20} step={1} value={draft.blur ?? 0} format={(v) => `${v}px`}
                  onChange={(blur) => change({ blur: blur || undefined })} />
                <Slider name="Dim" min={0} max={0.7} step={0.05} value={draft.dim ?? 0} format={(v) => `${Math.round(v * 100)}%`}
                  onChange={(dim) => change({ dim: dim || undefined })} />
              </div>
            </div>

            <div className="pt-5">
              <h4 className={heading}>Brand colour</h4>
              <p className={help}>Colours the Start button and the icons on the kiosk.</p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {ACCENTS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    data-allow-offtheme
                    aria-label={`Use ${hex}`}
                    aria-pressed={draft.accent === hex}
                    onClick={() => { setHexDraft(null); change({ accent: hex }); }}
                    className={`flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-line sm:h-8 sm:w-8 ${focusRing}`}
                    style={{ background: hex }}
                  >
                    {draft.accent === hex && <Check className="size-4 text-fg-on-emphasis mix-blend-difference" aria-hidden="true" />}
                  </button>
                ))}
                <input
                  type="text"
                  spellCheck={false}
                  maxLength={7}
                  aria-label="Accent colour as hex"
                  aria-invalid={hexInvalid}
                  value={hexDraft ?? draft.accent}
                  onChange={(e) => typeAccent(e.target.value)}
                  onBlur={() => setHexDraft(null)}
                  className="h-11 w-28 rounded-lg border border-line bg-surface px-2.5 font-mono text-xs text-fg sm:h-9"
                />
                <button type="button" className={actionBtn} disabled={draft.accent === theme.accent}
                  onClick={() => { setHexDraft(null); change({ accent: theme.accent }); }}>
                  Use theme colour
                </button>
              </div>
              {hexInvalid && <p className="mt-1 text-xs text-danger-fg">Enter a hex colour such as #2b6cf6.</p>}
            </div>
          </section>
        </div>

        <div className="order-1 min-w-0 space-y-2 xl:sticky xl:top-3 xl:order-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className={heading}>Live preview</h4>
            <div role="group" aria-label="Preview view" className="inline-flex gap-1 rounded-full border border-line bg-surface-muted p-1">
              {([["home", "Home view"], ["split", "Side by side"], ["tablet", "Tablet"]] as const).map(([id, label]) => (
                <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)} className={chip}>
                  {label}
                </button>
              ))}
            </div>
          </div>
          {view === "tablet" ? (
            <div className="grid grid-cols-2 gap-3">
              {(["home", "split"] as const).map((frameView) => (
                <Preview key={frameView} orgId={orgId} terminalId={terminalId} appearance={draft} view={frameView} tablet />
              ))}
            </div>
          ) : (
            <Preview key="landscape" orgId={orgId} terminalId={terminalId} appearance={draft} view={view} />
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-fg-muted">{terminalName} · {locationLabel} · {view === "tablet" ? "768 × 1024" : "1920 × 1080"}</p>
            <button type="button" className={actionBtn} onClick={() => setFullScreen(true)}>
              <Maximize2 className="size-3.5" aria-hidden="true" />Preview full screen
            </button>
          </div>
        </div>
      </div>

      <div className="sticky bottom-0 z-20 -mx-4 -mb-4 flex flex-wrap items-center justify-between gap-2 rounded-b-2xl border-t border-line bg-surface px-4 py-3">
        <p role="status" className={`text-xs font-semibold ${dirty ? "text-warning-fg-600" : "text-fg-muted"}`}>
          {dirty ? "Unsaved changes" : "All changes saved"}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className={actionBtn} disabled={isBuiltIn} onClick={() => setDraft({ ...BUILT_IN_APPEARANCE })}>
            <RotateCcw className="size-3.5" aria-hidden="true" />Reset to default
          </button>
          <button type="button" className={actionBtn} disabled={!dirty} onClick={() => setDraft(stored)}>
            Discard changes
          </button>
          <button
            type="button"
            onClick={() => void save()}
            disabled={busy !== null || (!dirty && !outdated)}
            className={`inline-flex min-h-11 sm:min-h-9 cursor-pointer items-center gap-2 rounded-xl bg-emphasis px-4 text-xs font-semibold text-fg-on-emphasis shadow-xs hover:bg-emphasis-soft-alt3 disabled:cursor-default disabled:opacity-50 ${focusRing}`}
          >
            {busy === "saving" && <Loader2 className="size-3.5 animate-spin" />}
            Save appearance
          </button>
        </div>
      </div>

      <Dialog.Root open={fullScreen} onOpenChange={setFullScreen}>
        <Dialog.Portal>
          <Dialog.Content aria-describedby={undefined} className="fixed inset-0 z-[1000] bg-surface">
            <Dialog.Title className="sr-only">Full screen preview of {terminalName}</Dialog.Title>
            <Preview orgId={orgId} terminalId={terminalId} appearance={draft} view={view === "tablet" ? "home" : view} tablet={view === "tablet"} fill />
            <Dialog.Close className={`${actionBtn} absolute bottom-3 right-3 shadow-lg`}>
              <X className="size-4" aria-hidden="true" />Close preview
            </Dialog.Close>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
