import { useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { ChevronDown, Copy, Download, Upload } from "lucide-react";
import DrawerShell from "../ui/DrawerShell";
import { useMediaQuery } from "../../../hooks/useMediaQuery";
import { useTheme } from "../../context/ThemeContext";
import { getPreset } from "../../../theme/presets";
import { MAX_FILE_BYTES, SAMPLE_THEME, buildThemeFile, parseThemeFile, themeFileName, type ParseResult } from "../../../theme/themeFile";
import ThemeThumb from "./ThemeThumb";
import { download, imageDataUrl } from "./themeDownload";

export type TransferTab = "import" | "export";

const button = "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-line bg-surface px-3.5 text-xs font-semibold text-fg-secondary hover:bg-surface-muted disabled:cursor-default disabled:opacity-50 sm:min-h-9";
const primary = "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-primary px-4 text-xs font-semibold text-fg-on-primary disabled:cursor-default disabled:opacity-50 sm:min-h-9";
const box = "rounded-2xl border border-line bg-card p-4";
const title = "text-xs font-bold uppercase tracking-wider text-fg";
const code = "max-h-56 overflow-auto rounded-xl border border-line bg-surface-muted p-3 font-mono text-[11px] leading-relaxed text-fg-secondary";

const copy = (text: string) => navigator.clipboard.writeText(text).then(() => "Copied.", () => "Copying was blocked by the browser.");

function ImportTab({ onDone }: { onDone: () => void }) {
  const { applyTheme, saveCustomTheme, resolvedTheme } = useTheme();
  const [text, setText] = useState("");
  const [result, setResult] = useState<ParseResult | null>(null);
  const [paste, setPaste] = useState(false);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  /** Set once this file is in My themes, so applying it marks that card as active. */
  const [savedId, setSavedId] = useState<string>();
  const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const sample = useMemo(() => JSON.stringify(SAMPLE_THEME, null, 2), []);

  const check = (next: string, options?: { useClassic?: boolean }) => {
    setText(next);
    setSavedId(undefined);
    setNote(null);
    setResult(next.trim() ? parseThemeFile(next, options) : null);
  };
  const read = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > MAX_FILE_BYTES) return setResult({ ok: false, errors: ["The file is larger than 2 MB."] });
    if (!/\.json$/i.test(f.name)) return setResult({ ok: false, errors: ["Choose a .mantratheme.json file."] });
    check(await f.text());
  };
  const drop = (e: DragEvent) => { e.preventDefault(); setOver(false); void read(e.dataTransfer.files[0]); };
  const run = async (action: () => Promise<void>, done: string) => {
    setBusy(true);
    try { await action(); setNote({ text: done }); }
    catch (e) { setNote({ text: e instanceof Error ? e.message : "That theme could not be used.", error: true }); }
    finally { setBusy(false); }
  };
  const theme = result?.theme ?? null;

  return (
    <div className="space-y-4">
      <div onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}
        className={`flex flex-col items-center gap-2 rounded-2xl border border-dashed p-5 text-center ${over ? "border-primary bg-surface-muted" : "border-line-strong bg-surface-subtle"}`}>
        <Upload className="size-6 text-fg-muted" aria-hidden="true" />
        <p className="text-xs text-fg-muted">Drop a theme file here, up to 2 MB</p>
        <input ref={file} type="file" accept=".json,application/json" className="sr-only" tabIndex={-1} aria-hidden="true" data-testid="theme-file"
          onChange={(e) => { void read(e.target.files?.[0]); e.target.value = ""; }} />
        <button type="button" className={button} onClick={() => file.current?.click()}>Choose file</button>
      </div>

      <div>
        <button type="button" aria-expanded={paste} onClick={() => setPaste(!paste)} className="flex min-h-11 cursor-pointer items-center gap-1.5 text-xs font-semibold text-fg-secondary sm:min-h-8">
          <ChevronDown className={`size-4 ${paste ? "rotate-180" : ""}`} aria-hidden="true" />Paste JSON
        </button>
        {paste && (
          <textarea aria-label="Theme JSON" value={text} onChange={(e) => check(e.target.value)} rows={7} spellCheck={false}
            className="w-full rounded-xl border border-line bg-surface p-3 font-mono text-[11px] text-fg" />
        )}
      </div>

      {result && !result.ok && (
        <div role="alert" className="rounded-2xl bg-danger-bg p-4 text-xs text-danger-fg">
          <p className="font-bold">This theme cannot be imported</p>
          <ul className="mt-1.5 list-disc space-y-1 pl-4">{result.errors?.map((e) => <li key={e}>{e}</li>)}</ul>
          {result.unknownPreset && <button type="button" className={`${button} mt-3`} onClick={() => check(text, { useClassic: true })}>Use Classic as base</button>}
        </div>
      )}

      {theme && (
        <div className={box} data-testid="import-preview">
          <p className={title}>Preview</p>
          <div className="mt-3 overflow-hidden rounded-xl border border-line-subtle">
            <ThemeThumb preset={getPreset(theme.basePreset)} mode={theme.mode === "system" ? resolvedTheme : theme.mode} primary={theme.primary} secondary={theme.secondary} />
          </div>
          <p className="mt-3 text-sm font-bold text-fg">{theme.name}</p>
          <p className="text-xs capitalize text-fg-muted">{getPreset(theme.basePreset).name} · {theme.mode} · background {theme.background.type}</p>
          <div className="mt-2 flex gap-3 font-mono text-xs text-fg-muted">
            {[theme.primary, theme.secondary].map((hex, i) => hex && (
              <span key={i} className="flex items-center gap-1.5"><span className="size-5 rounded-full border border-line" style={{ background: hex }} />{hex}</span>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className={primary} disabled={busy} onClick={() => void run(async () => { await applyTheme(theme, savedId); onDone(); }, "Theme applied.")}>Apply theme</button>
            <button type="button" className={button} disabled={busy || !!savedId} onClick={() => void run(async () => setSavedId(await saveCustomTheme(theme)), "Saved to My themes.")}>Save to My themes</button>
          </div>
        </div>
      )}
      <p role="status" className={`min-h-4 text-xs ${note?.error ? "text-danger-fg" : "text-fg-muted"}`}>{note?.text}</p>

      <section aria-label="How to import" className={box}>
        <h3 className={title}>How to import</h3>
        <ol className="mt-2 list-decimal space-y-1 pl-4 text-xs text-fg-secondary">
          <li>Export a theme, or download the sample below.</li>
          <li>Add the file above, or paste its JSON.</li>
          <li>Check the preview, then apply or save it.</li>
        </ol>
        <pre aria-label="Sample theme file" tabIndex={0} className={`${code} mt-3`}>{sample}</pre>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className={button} onClick={() => void copy(sample).then((t) => setNote({ text: t }))}><Copy className="size-4" aria-hidden="true" />Copy</button>
          <button type="button" className={button} onClick={() => download(sample, themeFileName(SAMPLE_THEME.name))}><Download className="size-4" aria-hidden="true" />Download sample file</button>
        </div>
      </section>
    </div>
  );
}

function ExportTab({ onHelp }: { onHelp: () => void }) {
  const { config, customThemes } = useTheme();
  const preset = getPreset(config.preset);
  const [name, setName] = useState(() => customThemes.find((c) => c.id === config.custom)?.theme.name ?? preset.name);
  const [include, setInclude] = useState(false);
  const [image, setImage] = useState<string>();
  const [note, setNote] = useState("");
  const [created] = useState(() => new Date().toISOString());
  const hasImage = config.background.type === "image";
  useEffect(() => { if (hasImage) void imageDataUrl().then(setImage); }, [hasImage]);
  const theme = buildThemeFile(config, name, include ? image : undefined, created);
  const json = JSON.stringify(theme, null, 2);
  const shown = theme.image ? JSON.stringify({ ...theme, image: `${theme.image.slice(0, 40)}…` }, null, 2) : json;
  const rows: Array<[string, string]> = [
    ["Base theme", preset.name], ["Mode", config.mode],
    ["Primary", config.primary ?? "Theme default"], ["Secondary", config.secondary ?? "Theme default"], ["Background", config.background.type],
  ];

  return (
    <div className="space-y-4">
      <div className={box}>
        <label className="block text-xs font-semibold text-fg-secondary">
          Name
          <input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} className="mt-1.5 h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm text-fg sm:h-9" />
        </label>
        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
          {rows.map(([label, value]) => (
            <div key={label}><dt className="text-fg-muted">{label}</dt><dd className="font-semibold capitalize text-fg">{value}</dd></div>
          ))}
        </dl>
        {hasImage && (
          <label className="mt-3 flex min-h-11 cursor-pointer items-center gap-2.5 text-xs font-semibold text-fg-secondary">
            <input type="checkbox" checked={include} disabled={!image} onChange={(e) => setInclude(e.target.checked)} className="size-4 accent-primary-600" />
            Include background image{image ? ` (about ${Math.round(image.length / 1366)} KB)` : ""}
          </label>
        )}
      </div>
      <pre aria-label="Theme file preview" tabIndex={0} className={code}>{shown}</pre>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={primary} onClick={() => download(json, themeFileName(theme.name))}><Download className="size-4" aria-hidden="true" />Download file</button>
        <button type="button" className={button} onClick={() => void copy(json).then(setNote)}><Copy className="size-4" aria-hidden="true" />Copy JSON</button>
      </div>
      <p role="status" className="min-h-4 text-xs text-fg-muted">{note}</p>
      <p className="text-xs text-fg-muted">
        The file holds theme settings only, never clinical or personal data.{" "}
        <button type="button" onClick={onHelp} className="min-h-11 cursor-pointer font-semibold text-link underline sm:min-h-0">How to import</button>
      </p>
    </div>
  );
}

/** Import and export of theme files: a right drawer, or a bottom sheet on phones. */
export default function ThemeTransferDrawer({ tab, onTab, onClose }: { tab: TransferTab | null; onTab: (t: TransferTab) => void; onClose: () => void }) {
  const phone = useMediaQuery("(max-width: 639px)");
  return (
    <DrawerShell
      isOpen={tab !== null}
      onClose={onClose}
      title="Theme files"
      width="max-w-[560px]"
      isModal={phone}
      tabs={
        <div role="tablist" aria-label="Theme files" className="flex gap-5">
          {(["import", "export"] as const).map((t) => (
            <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => onTab(t)}
              className={`min-h-11 cursor-pointer border-b-2 text-xs font-semibold capitalize sm:min-h-8 ${tab === t ? "border-primary text-fg" : "border-transparent text-fg-muted"}`}>{t}</button>
          ))}
        </div>
      }
    >
      {tab === "export" ? <ExportTab onHelp={() => onTab("import")} /> : <ImportTab onDone={onClose} />}
    </DrawerShell>
  );
}
