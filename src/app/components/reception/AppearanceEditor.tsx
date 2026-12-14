/**
 * AppearanceEditor.tsx
 *
 * Avatar, theme, background and accent for one kiosk terminal, or for the clinic
 * default. The preview is the real /reception page in an iframe, with camera,
 * voice and the live avatar off, fed the unsaved draft by postMessage.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { AlertCircle, Check, ImageUp, Loader2 } from "lucide-react";
import { SELECTABLE_AVATARS, findAvatar } from "../../../config/avatars";
import {
  DEFAULT_GLASS,
  GRADIENTS,
  THEMES,
  THEME_IDS,
  kioskLook,
  validateAppearance,
  type KioskAppearance,
  type KioskBackground,
} from "../../../config/receptionAppearance";
import { storeBackgroundImage } from "../../../reception/lib/appearance/backgroundImages";
import { PREVIEW_MESSAGE, PREVIEW_READY_MESSAGE } from "../../../reception/lib/appearance/useKioskAppearance";

interface Props {
  orgId: string;
  /** Null edits the clinic default. */
  terminalId: string | null;
  saved: KioskAppearance | undefined;
  clinicDefault?: KioskAppearance;
  onSave: (appearance: KioskAppearance | undefined) => void;
  onDirtyChange: (dirty: boolean) => void;
}

const PREVIEW_WIDTH = 1366;
const PREVIEW_HEIGHT = 820;

const label = "block text-[10px] font-bold uppercase tracking-wider text-fg-muted-alt mb-2";
const card = (selected: boolean) =>
  `relative rounded-xl border p-2 text-left transition-colors cursor-pointer bg-surface ${
    selected ? "border-brand ring-2 ring-brand/20" : "border-line-alt hover:bg-surface-subtle"
  }`;
const secondary =
  "px-3.5 py-2 rounded-xl border border-line-alt bg-surface hover:bg-surface-subtle text-xs font-semibold text-fg-soft-alt2 cursor-pointer disabled:opacity-50 disabled:cursor-default";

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

function Slider(props: {
  name: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  onChange: (value: number) => void;
}) {
  return (
    <label className="flex items-center gap-3 text-xs font-semibold text-fg-secondary">
      <span className="w-24 shrink-0">{props.name}</span>
      <input
        type="range"
        min={props.min}
        max={props.max}
        step={props.step}
        value={props.value}
        onChange={(e) => props.onChange(Number(e.target.value))}
        className="flex-1 accent-brand"
      />
      <span className="w-12 text-right tabular-nums">
        {props.value}
        {props.unit}
      </span>
    </label>
  );
}

function Preview({ orgId, terminalId, appearance }: {
  orgId: string;
  terminalId: string | null;
  appearance: KioskAppearance | null;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [slow, setSlow] = useState(false);
  const [scale, setScale] = useState(0.4);
  const latest = useRef(appearance);
  latest.current = appearance;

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

  useEffect(send, [appearance, send]);

  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setScale(element.clientWidth / PREVIEW_WIDTH));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const query = new URLSearchParams({ preview: "1", org: orgId, terminal: terminalId ?? "preview_default" });

  return (
    <div
      ref={box}
      className="relative w-full overflow-hidden rounded-xl border border-line-alt bg-surface-muted"
      style={{ height: PREVIEW_HEIGHT * scale }}
    >
      <iframe
        ref={frame}
        title="Kiosk preview"
        src={`/reception?${query.toString()}`}
        tabIndex={-1}
        className="absolute top-0 left-0 origin-top-left pointer-events-none"
        style={{ width: PREVIEW_WIDTH, height: PREVIEW_HEIGHT, transform: `scale(${scale})` }}
      />
      {!ready && (
        <div className="absolute inset-0 flex items-center justify-center gap-2 bg-surface-muted text-xs font-semibold text-fg-muted">
          {slow ? (
            <>
              <AlertCircle className="w-4 h-4" /> The preview did not load. Saving still works.
            </>
          ) : (
            <>
              <Loader2 className="w-4 h-4 animate-spin" /> Loading preview…
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default function AppearanceEditor({
  orgId,
  terminalId,
  saved,
  clinicDefault,
  onSave,
  onDirtyChange,
}: Props) {
  const isTerminal = terminalId !== null;
  const stored = useMemo(() => {
    if (saved === undefined) return { value: undefined, broken: false };
    const result = validateAppearance(saved);
    return result.ok ? { value: result.value, broken: false } : { value: undefined, broken: true };
  }, [saved]);

  const [draft, setDraft] = useState<KioskAppearance | undefined>(stored.value);
  const [busy, setBusy] = useState<"saving" | "uploading" | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const dirty = JSON.stringify(draft) !== JSON.stringify(stored.value);

  useEffect(() => {
    onDirtyChange(dirty);
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, onDirtyChange]);
  useEffect(() => () => onDirtyChange(false), [onDirtyChange]);

  // What the controls show: the draft, or what would be inherited.
  const current: KioskAppearance = draft ?? clinicDefault ?? { themeId: "clinical-blue" };
  const change = (patch: Partial<KioskAppearance>) => {
    const next = { ...current, ...patch };
    // `undefined` means "not set": keep the stored object free of such keys.
    (Object.keys(next) as (keyof KioskAppearance)[]).forEach((key) => next[key] === undefined && delete next[key]);
    setDraft(next);
  };
  const background = current.background;
  const setBackground = (value: KioskBackground | undefined) => change({ background: value });
  const theme = THEMES[current.themeId];
  const glass = current.glass ?? DEFAULT_GLASS;
  const avatar = findAvatar(current.avatarId ?? clinicDefault?.avatarId) ?? SELECTABLE_AVATARS[0];

  const previewAppearance = useMemo(() => {
    const effective = draft ?? clinicDefault;
    if (!effective) return null;
    return effective.avatarId || !clinicDefault?.avatarId
      ? effective
      : { ...effective, avatarId: clinicDefault.avatarId };
  }, [draft, clinicDefault]);

  const upload = async (file: File | undefined) => {
    if (!file) return;
    setBusy("uploading");
    setUploadError(null);
    try {
      const imageUrl = await storeBackgroundImage(orgId, file);
      setBackground({ type: "image", imageUrl, blur: 0, dim: 0.2 });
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
      let value = draft;
      if (value) {
        const result = validateAppearance(value);
        if (result.ok === false) return void toast.error(result.error);
        value = result.value;
        const rejected = await serverCheck(value);
        if (rejected) return void toast.error(rejected);
      }
      onSave(value);
      setDraft(value);
      toast.success(value ? "Appearance saved" : "Reset to default");
    } catch (error) {
      console.error("Failed to save appearance:", error);
      toast.error("Failed to save the appearance");
    } finally {
      setBusy(null);
    }
  };

  const backgroundModes = [
    { id: "theme", name: "Theme default" },
    { id: "gradient", name: "Gradient" },
    { id: "solid", name: "Solid colour" },
    { id: "image", name: "Image" },
  ] as const;
  const [mode, setMode] = useState<string>(background?.type ?? "theme");
  useEffect(() => setMode(background?.type ?? "theme"), [background?.type]);

  return (
    <div className="space-y-5 pt-4 border-t border-line-alt">
      {stored.broken && (
        <p role="alert" className="flex items-center gap-2 text-xs font-semibold text-danger-fg-600">
          <AlertCircle className="w-4 h-4" /> The saved appearance is not valid, so the default is used. Save to replace it.
        </p>
      )}
      {isTerminal && !draft && (
        <p className="text-xs text-fg-muted">
          This terminal uses the clinic default. Change anything below to give it its own look.
        </p>
      )}

      <div className="grid gap-6 xl:grid-cols-2">
        <div className="space-y-5 min-w-0">
          <fieldset>
            <legend className={label}>Avatar</legend>
            {SELECTABLE_AVATARS.length === 0 ? (
              <p className="text-xs text-fg-muted">No avatars are configured.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {isTerminal && (
                  <button
                    type="button"
                    aria-pressed={!draft?.avatarId}
                    onClick={() => draft && change({ avatarId: undefined })}
                    className={`${card(!draft?.avatarId)} w-24 flex items-center justify-center text-xs font-semibold text-center`}
                  >
                    Use clinic default
                  </button>
                )}
                {SELECTABLE_AVATARS.map((option) => {
                  const selected = isTerminal ? draft?.avatarId === option.id : avatar.id === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => change({ avatarId: option.id })}
                      className={`${card(selected)} w-24`}
                    >
                      <img src={option.thumbnail} alt="" className="w-full aspect-square rounded-lg object-cover bg-surface-muted" />
                      <span className="block mt-1 text-xs font-semibold text-fg-alt truncate">{option.name}</span>
                    </button>
                  );
                })}
              </div>
            )}
            {!avatar.keyed && (
              <p className="mt-2 text-xs text-fg-muted">{avatar.name} keeps its own background on the kiosk.</p>
            )}
          </fieldset>

          <fieldset>
            <legend className={label}>Theme</legend>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {THEME_IDS.map((id) => {
                const look = kioskLook({ themeId: id });
                const t = THEMES[id];
                const gradient = GRADIENTS.find((g) => g.id === t.gradientId)!;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={current.themeId === id}
                    onClick={() => change({ themeId: id })}
                    className={card(current.themeId === id)}
                  >
                    <span
                      aria-hidden="true"
                      className="flex items-end justify-between h-14 rounded-lg p-1.5"
                      style={{ background: `linear-gradient(135deg, ${gradient.stops.join(", ")})` }}
                    >
                      <span
                        className="w-6 h-6"
                        style={{ background: look.vars["--rx-panel"] ?? "rgba(255,255,255,0.15)", border: `1px solid ${t.border}`, borderRadius: Math.min(t.tileRadius / 2, 10) }}
                      />
                      <span className="h-3 w-10 rounded-full" style={{ background: t.accent }} />
                    </span>
                    <span className="block mt-1.5 text-xs font-semibold text-fg-alt">{t.label}</span>
                    <span className="block text-[11px] text-fg-muted leading-tight">{t.description}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <fieldset className="space-y-3">
            <legend className={label}>Background</legend>
            <div className="flex flex-wrap gap-2">
              {backgroundModes.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={mode === option.id}
                  onClick={() => {
                    setMode(option.id);
                    if (option.id === "theme") setBackground(undefined);
                    if (option.id === "gradient") setBackground({ type: "gradient", gradientId: theme.gradientId });
                    if (option.id === "solid") setBackground({ type: "solid", color: GRADIENTS.find((g) => g.id === "mist")!.stops[1] });
                  }}
                  className={`${card(mode === option.id)} text-xs font-semibold px-3 py-1.5`}
                >
                  {option.name}
                </button>
              ))}
            </div>

            {background?.type === "gradient" && mode === "gradient" && (
              <div className="flex flex-wrap gap-2">
                {GRADIENTS.map((gradient) => (
                  <button
                    key={gradient.id}
                    type="button"
                    aria-label={gradient.label}
                    aria-pressed={background.gradientId === gradient.id}
                    title={gradient.label}
                    onClick={() => setBackground({ type: "gradient", gradientId: gradient.id })}
                    className={`w-11 h-11 rounded-xl border cursor-pointer flex items-center justify-center ${
                      background.gradientId === gradient.id ? "border-brand ring-2 ring-brand/30" : "border-line-alt"
                    }`}
                    style={{ background: `linear-gradient(135deg, ${gradient.stops.join(", ")})` }}
                  >
                    {background.gradientId === gradient.id && <Check className="w-4 h-4 text-fg-on-emphasis mix-blend-difference" />}
                  </button>
                ))}
              </div>
            )}

            {background?.type === "solid" && mode === "solid" && (
              <label className="flex items-center gap-3 text-xs font-semibold text-fg-secondary">
                <input
                  type="color"
                  value={background.color}
                  onChange={(e) => setBackground({ type: "solid", color: e.target.value })}
                  className="w-11 h-11 rounded-lg border border-line-alt cursor-pointer"
                />
                {background.color}
              </label>
            )}

            {mode === "image" && (
              <div className="space-y-3">
                <label className={`${secondary} inline-flex items-center gap-2`}>
                  {busy === "uploading" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImageUp className="w-3.5 h-3.5" />}
                  {background?.type === "image" ? "Replace image" : "Upload image"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    disabled={busy !== null}
                    onChange={(e) => {
                      void upload(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                </label>
                <p className="text-[11px] text-fg-muted">JPG, PNG or WEBP up to 3 MB. Stored in this browser.</p>
                {uploadError && (
                  <p role="alert" className="text-xs font-semibold text-danger-fg-600">{uploadError}</p>
                )}
                {background?.type === "image" && (
                  <>
                    <Slider name="Blur" min={0} max={20} step={1} unit="px" value={background.blur ?? 0}
                      onChange={(blur) => setBackground({ ...background, blur })} />
                    <Slider name="Dim" min={0} max={0.7} step={0.05} value={background.dim ?? 0}
                      onChange={(dim) => setBackground({ ...background, dim })} />
                  </>
                )}
              </div>
            )}
          </fieldset>

          <fieldset>
            <legend className={label}>Accent colour</legend>
            <div className="flex items-center gap-3">
              <input
                type="color"
                aria-label="Accent colour"
                value={current.accentColor ?? theme.accent}
                onChange={(e) => change({ accentColor: e.target.value })}
                className="w-11 h-11 rounded-lg border border-line-alt cursor-pointer"
              />
              <button type="button" className={secondary} disabled={!current.accentColor}
                onClick={() => change({ accentColor: undefined })}>
                Use theme accent
              </button>
            </div>
          </fieldset>

          {current.themeId === "glass" && (
            <fieldset className="space-y-2">
              <legend className={label}>Glass</legend>
              <Slider name="Frost blur" min={0} max={40} step={1} unit="px" value={glass.blur}
                onChange={(blur) => change({ glass: { ...glass, blur } })} />
              <Slider name="Panel opacity" min={0.05} max={0.9} step={0.05} value={glass.opacity}
                onChange={(opacity) => change({ glass: { ...glass, opacity } })} />
              <p className="text-[11px] text-fg-muted">Opacity is limited or raised where needed to keep text readable.</p>
            </fieldset>
          )}
        </div>

        <div className="space-y-3 min-w-0">
          <span className={label}>Live preview</span>
          <Preview orgId={orgId} terminalId={terminalId} appearance={previewAppearance} />
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void save()}
              disabled={busy !== null || (!dirty && !stored.broken)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-emphasis-soft-alt3 hover:bg-scrim text-fg-on-emphasis rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-default"
            >
              {busy === "saving" && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Save appearance
            </button>
            <button type="button" className={secondary} disabled={!dirty} onClick={() => setDraft(stored.value)}>
              Discard changes
            </button>
            <button type="button" className={secondary} disabled={draft === undefined && !stored.broken}
              onClick={() => setDraft(undefined)}>
              Reset to default
            </button>
            {dirty && <span className="text-xs font-semibold text-warning-fg-600">Unsaved changes</span>}
          </div>
        </div>
      </div>
    </div>
  );
}
