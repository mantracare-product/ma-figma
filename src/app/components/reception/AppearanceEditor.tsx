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
import * as Tabs from "@radix-ui/react-tabs";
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
import { PREVIEW_MESSAGE, PREVIEW_READY_MESSAGE } from "../../../reception/lib/appearance/useKioskAppearance";

interface Props {
  orgId: string;
  terminalId: string;
  terminalName: string;
  /** Whatever is stored, possibly missing or in the old format. */
  saved: unknown;
  onSave: (appearance: KioskAppearance) => void;
  onDirtyChange: (dirty: boolean) => void;
}

const PREVIEW_WIDTH = 1366;
const PREVIEW_HEIGHT = 820;
const ACCENTS = ["#1456f0", "#0f766e", "#7c3aed", "#be185d", "#b45309", "#d4af37", "#111827"];

const heading = "text-xs font-bold uppercase tracking-wider text-fg";
const help = "mt-1 text-xs text-fg-muted";
const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
const actionBtn = `inline-flex min-h-11 sm:min-h-9 items-center justify-center gap-2 rounded-xl border border-line bg-surface px-3.5 text-xs font-semibold text-fg-secondary hover:bg-surface-muted cursor-pointer disabled:opacity-50 disabled:cursor-default ${focusRing}`;
const card = `group relative flex cursor-pointer flex-col rounded-2xl border border-line bg-surface p-2 text-left transition-[translate,box-shadow] hover:shadow-md motion-safe:hover:-translate-y-0.5 data-[state=checked]:border-transparent data-[state=checked]:ring-2 data-[state=checked]:ring-primary ${focusRing}`;
const tabTrigger = `min-h-11 sm:min-h-8 flex-1 cursor-pointer rounded-full px-3 text-xs font-medium text-fg-secondary hover:text-fg data-[state=active]:bg-surface data-[state=active]:font-semibold data-[state=active]:text-fg data-[state=active]:shadow-xs ${focusRing}`;

function SelectedMark() {
  return (
    <RadioGroup.Indicator className="absolute right-3 top-3 flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[11px] font-semibold text-fg-on-primary shadow-sm">
      <Check className="size-3" aria-hidden="true" />Active
    </RadioGroup.Indicator>
  );
}

/** A lazy picture that turns into a neutral placeholder when the file is missing. */
function Thumb({ src, color, name }: { src: string; color: string; name: string }) {
  const [missing, setMissing] = useState(false);
  return (
    <span className="relative block aspect-video w-full overflow-hidden rounded-xl" style={{ background: color }}>
      {missing ? (
        <span className="absolute inset-0 flex items-center justify-center bg-surface-muted text-[11px] font-medium text-fg-muted">
          <ImageOff className="mr-1.5 size-3.5" aria-hidden="true" />Image not added yet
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

/** A small mock of the kiosk: the theme's real picture with its panels on top. */
function ThemeMock({ id }: { id: ThemeId }) {
  const theme = THEMES[id];
  const picture = findBackground(theme.backgroundId);
  const palette = theme[picture?.tone ?? "dark"];
  const panel = {
    background: palette.panel,
    border: `1px solid ${palette.border}`,
    opacity: Math.max(palette.alpha, 0.75),
  };
  return (
    <span className="relative block" aria-hidden="true">
      {picture ? (
        <Thumb src={picture.thumb} color={picture.color} name={picture.name} />
      ) : (
        <span className="block aspect-video w-full rounded-xl bg-gradient-to-br from-emphasis-alt6 via-emphasis-soft-alt10 to-emphasis-soft-alt11" />
      )}
      {[0, 1].map((side) => (
        <span
          key={side}
          className="absolute top-[28%] flex h-5 w-5 items-center justify-center"
          style={{ ...panel, [side ? "right" : "left"]: "8%", borderRadius: Math.min(theme.tileRadius / 3, 8) }}
        >
          <span className="size-2 rounded-sm" style={{ background: palette.accent }} />
        </span>
      ))}
      <span
        className="absolute bottom-[8%] left-1/2 flex h-4 w-1/2 -translate-x-1/2 items-center gap-1 px-1.5"
        style={{ ...panel, borderRadius: Math.min(theme.pillRadius, 8) }}
      >
        <span className="size-1.5 rounded-full" style={{ background: palette.accent }} />
        <span className="h-1 flex-1 rounded-full opacity-60" style={{ background: palette.text }} />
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
function Preview(props: { orgId: string; terminalId: string; appearance: KioskAppearance; fill?: boolean }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [slow, setSlow] = useState(false);
  const [scale, setScale] = useState(0.4);
  const latest = useRef(props.appearance);
  latest.current = props.appearance;

  const send = useCallback(() => {
    frame.current?.contentWindow?.postMessage(
      { type: PREVIEW_MESSAGE, appearance: latest.current },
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

  useEffect(send, [props.appearance, send]);

  useEffect(() => {
    const element = box.current;
    if (!element || props.fill) return;
    const observer = new ResizeObserver(() => setScale(element.clientWidth / PREVIEW_WIDTH));
    observer.observe(element);
    return () => observer.disconnect();
  }, [props.fill]);

  const query = new URLSearchParams({ preview: "1", org: props.orgId, terminal: props.terminalId });

  return (
    <div
      ref={box}
      className={`relative w-full overflow-hidden bg-surface-muted ${props.fill ? "h-full" : "rounded-2xl border border-line"}`}
      style={props.fill ? undefined : { height: PREVIEW_HEIGHT * scale }}
    >
      <iframe
        ref={frame}
        title={props.fill ? "Full screen kiosk preview" : "Kiosk preview"}
        src={`/reception?${query.toString()}`}
        tabIndex={-1}
        className={props.fill ? "size-full" : "pointer-events-none absolute left-0 top-0 origin-top-left"}
        style={props.fill ? undefined : { width: PREVIEW_WIDTH, height: PREVIEW_HEIGHT, transform: `scale(${scale})` }}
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

export default function AppearanceEditor({ orgId, terminalId, terminalName, saved, onSave, onDirtyChange }: Props) {
  const stored = useMemo(() => normalizeAppearance(saved), [saved]);
  /** Something was saved that this version cannot use as it is. */
  const outdated = saved !== undefined && validateAppearance(saved).ok === false;

  const [draft, setDraft] = useState<KioskAppearance>(stored);
  const [busy, setBusy] = useState<"saving" | "uploading" | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [category, setCategory] = useState<BackgroundCategory | "all">("all");
  const [fullScreen, setFullScreen] = useState(false);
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
  const themeImage = findBackground(theme.backgroundId);
  const image = findBackground(draft.backgroundId) ?? themeImage;
  const uploaded = draft.backgroundId?.startsWith("kiosk-image:") ? draft.backgroundId : null;
  const uploadedData = useMemo(() => (uploaded ? readBackgroundImage(orgId, uploaded) : null), [orgId, uploaded]);
  const hasImage = Boolean(uploaded || image);
  const palette = theme[(uploaded ? draft.backgroundTone : image?.tone) ?? "dark"];
  const glass = draft.glass ?? { blur: theme.blur, opacity: palette.alpha };
  const shown = BACKGROUNDS.filter((item) => category === "all" || item.category === category);

  // A theme brings its own picture and accent.
  const pickTheme = (id: ThemeId) =>
    change({ themeId: id, backgroundId: undefined, backgroundTone: undefined, blur: undefined, dim: undefined, accentColor: undefined, glass: undefined });

  const upload = async (file: File | undefined) => {
    if (!file) return;
    setBusy("uploading");
    setUploadError(null);
    try {
      const stored = await storeBackgroundImage(orgId, file);
      change({ backgroundId: stored.ref, backgroundTone: stored.tone });
      if (!stored.widescreen) toast.warning("This image is not 16:9, so its edges will be cropped on the kiosk.");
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

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Tabs.Root defaultValue="avatar" className="order-2 min-w-0 lg:order-1">
          <Tabs.List aria-label="Appearance sections" className="flex gap-1 rounded-full border border-line bg-surface-muted p-1">
            <Tabs.Trigger value="avatar" className={tabTrigger}>Avatar</Tabs.Trigger>
            <Tabs.Trigger value="theme" className={tabTrigger}>Theme</Tabs.Trigger>
            <Tabs.Trigger value="background" className={tabTrigger}>Background</Tabs.Trigger>
            <Tabs.Trigger value="brand" className={tabTrigger}>Brand</Tabs.Trigger>
          </Tabs.List>

          <Tabs.Content value="avatar" className="pt-4">
            <h4 className={heading}>Avatar</h4>
            <p className={help}>Who greets visitors at this terminal.</p>
            {SELECTABLE_AVATARS.length === 0 ? (
              <p className={help}>No avatars are configured.</p>
            ) : (
              <RadioGroup.Root
                value={draft.avatarId}
                onValueChange={(avatarId) => change({ avatarId })}
                aria-label="Avatar"
                className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3"
              >
                {SELECTABLE_AVATARS.map((option) => (
                  <RadioGroup.Item key={option.id} value={option.id} className={card}>
                    <img src={option.thumbnail} alt="" loading="lazy" className="aspect-square w-full rounded-xl bg-surface-muted object-cover" />
                    <span className="mt-2 px-1 text-sm font-bold text-fg" style={{ fontFamily: "Outfit, sans-serif" }}>{option.name}</span>
                    {!option.keyed && (
                      <span className="mx-1 mt-1 w-fit rounded-full bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-fg-secondary">
                        Keeps its own background
                      </span>
                    )}
                    <SelectedMark />
                  </RadioGroup.Item>
                ))}
              </RadioGroup.Root>
            )}
          </Tabs.Content>

          <Tabs.Content value="theme" className="pt-4">
            <h4 className={heading}>Theme</h4>
            <p className={help}>Each theme has its own panels, picture and accent.</p>
            <RadioGroup.Root
              value={draft.themeId}
              onValueChange={(id) => pickTheme(id as ThemeId)}
              aria-label="Theme"
              className="mt-3 grid gap-3 sm:grid-cols-2"
            >
              {THEME_IDS.map((id) => (
                <RadioGroup.Item key={id} value={id} className={card}>
                  <ThemeMock id={id} />
                  <span className="mt-2 px-1 text-sm font-bold text-fg" style={{ fontFamily: "Outfit, sans-serif" }}>{THEMES[id].label}</span>
                  <span className="px-1 pb-1 text-xs leading-relaxed text-fg-muted">{THEMES[id].description}</span>
                  <SelectedMark />
                </RadioGroup.Item>
              ))}
            </RadioGroup.Root>
            {draft.themeId === "glass" && (
              <div className="mt-3 space-y-2">
                <Slider name="Frost blur" min={0} max={40} step={1} value={glass.blur} format={(v) => `${v}px`}
                  onChange={(blur) => change({ glass: { ...glass, blur } })} />
                <Slider name="Panel opacity" min={0.05} max={0.9} step={0.05} value={glass.opacity} format={(v) => `${Math.round(v * 100)}%`}
                  onChange={(opacity) => change({ glass: { ...glass, opacity } })} />
                <p className="text-xs text-fg-muted">Opacity is raised where needed to keep text readable.</p>
              </div>
            )}
          </Tabs.Content>

          <Tabs.Content value="background" className="pt-4">
            <h4 className={heading}>Background</h4>
            <p className={help}>Text and button colours follow the picture's brightness.</p>
            <div role="group" aria-label="Filter backgrounds" className="mt-3 flex flex-wrap gap-1.5">
              {[{ id: "all" as const, label: "All" }, ...BACKGROUND_CATEGORIES].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={category === item.id}
                  onClick={() => setCategory(item.id)}
                  className={`${actionBtn} rounded-full aria-pressed:border-transparent aria-pressed:ring-2 aria-pressed:ring-primary`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <RadioGroup.Root
              value={draft.backgroundId ?? "theme"}
              onValueChange={(id) =>
                change({ backgroundId: id === "theme" ? undefined : id, backgroundTone: id === uploaded ? draft.backgroundTone : undefined })
              }
              aria-label="Background"
              className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3"
            >
              <RadioGroup.Item value="theme" className={card}>
                {themeImage ? (
                  <Thumb key={themeImage.id} src={themeImage.thumb} color={themeImage.color} name={themeImage.name} />
                ) : (
                  <span className="block aspect-video w-full rounded-xl bg-gradient-to-br from-emphasis-alt6 via-emphasis-soft-alt10 to-emphasis-soft-alt11" />
                )}
                <span className="mt-1.5 px-1 text-xs font-semibold text-fg">Theme default</span>
                <SelectedMark />
              </RadioGroup.Item>
              {uploaded && (
                <RadioGroup.Item value={uploaded} className={card}>
                  <Thumb key={uploaded} src={uploadedData ?? ""} color="transparent" name="Your image" />
                  <span className="mt-1.5 px-1 text-xs font-semibold text-fg">Your image</span>
                  <SelectedMark />
                </RadioGroup.Item>
              )}
              {shown.map((item) => (
                <RadioGroup.Item key={item.id} value={item.id} className={card}>
                  <Thumb src={item.thumb} color={item.color} name={item.name} />
                  <span className="mt-1.5 px-1 text-xs font-semibold text-fg">{item.name}</span>
                  <SelectedMark />
                </RadioGroup.Item>
              ))}
            </RadioGroup.Root>

            <div className="mt-3">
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
              <button type="button" className={actionBtn} disabled={busy !== null} onClick={() => fileRef.current?.click()}>
                {busy === "uploading" ? <Loader2 className="size-4 animate-spin" /> : <ImageUp className="size-4" aria-hidden="true" />}
                {busy === "uploading" ? "Processing…" : "Upload your own"}
              </button>
              <p className={help}>JPG, PNG or WEBP up to 3 MB, ideally 16:9. Kept in this browser only. Do not use images containing patient information.</p>
              {uploadError && <p role="alert" className="mt-1 text-xs font-semibold text-danger-fg">{uploadError}</p>}
            </div>

            {hasImage && (
              <div className="mt-3 space-y-2">
                <Slider name="Blur" min={0} max={20} step={1} value={draft.blur ?? 0} format={(v) => `${v}px`}
                  onChange={(blur) => change({ blur: blur || undefined })} />
                <Slider name="Dim" min={0} max={0.7} step={0.05} value={draft.dim ?? 0} format={(v) => `${Math.round(v * 100)}%`}
                  onChange={(dim) => change({ dim: dim || undefined })} />
              </div>
            )}
          </Tabs.Content>

          <Tabs.Content value="brand" className="pt-4">
            <h4 className={heading}>Brand</h4>
            <p className={help}>The accent colours the action buttons.</p>
            <div className="mt-3 flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-surface p-3.5">
              <input
                type="color"
                aria-label="Accent colour"
                value={draft.accentColor ?? palette.accent}
                onChange={(e) => change({ accentColor: e.target.value })}
                className="h-11 w-11 cursor-pointer rounded-lg border border-line bg-surface p-1"
              />
              {ACCENTS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  data-allow-offtheme
                  aria-label={`Use ${hex}`}
                  aria-pressed={draft.accentColor === hex}
                  onClick={() => change({ accentColor: hex })}
                  className={`flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-line sm:h-8 sm:w-8 ${focusRing}`}
                  style={{ background: hex }}
                >
                  {draft.accentColor === hex && <Check className="size-4 text-fg-on-emphasis mix-blend-difference" aria-hidden="true" />}
                </button>
              ))}
              <button type="button" className={actionBtn} disabled={!draft.accentColor} onClick={() => change({ accentColor: undefined })}>
                Use theme accent
              </button>
            </div>
          </Tabs.Content>
        </Tabs.Root>

        <div className="order-1 min-w-0 space-y-2 lg:sticky lg:top-3 lg:order-2">
          <div className="flex items-center justify-between gap-2">
            <h4 className={heading}>Live preview</h4>
            <button type="button" className={actionBtn} onClick={() => setFullScreen(true)}>
              <Maximize2 className="size-3.5" aria-hidden="true" />Preview full screen
            </button>
          </div>
          <Preview orgId={orgId} terminalId={terminalId} appearance={draft} />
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
            <Preview orgId={orgId} terminalId={terminalId} appearance={draft} fill />
            <Dialog.Close className={`${actionBtn} absolute bottom-3 right-3 shadow-lg`}>
              <X className="size-4" aria-hidden="true" />Close preview
            </Dialog.Close>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
