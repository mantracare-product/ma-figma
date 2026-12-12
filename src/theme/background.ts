/**
 * App-canvas backgrounds. Only the canvas is decorated: tables, forms, cards, modals, drawers and the
 * chat composer keep opaque surface tokens. A canvas-coloured scrim is drawn over the decoration and
 * its opacity is never lower than what keeps muted text at 4.5:1 against the worst pixel underneath.
 */
import { contrastRatio, composite, hexToRgb, rgbToHex, parseColor, type RGB } from "./color";
import type { BackgroundConfig } from "./config";

export const GRADIENTS: Array<{ id: string; name: string; stops: string[] }> = [
  { id: "dawn", name: "Dawn", stops: ["#fde8d7", "#f3d9fa", "#dbe4ff"] },
  { id: "lagoon", name: "Lagoon", stops: ["#d3f9d8", "#c5f6fa", "#d0ebff"] },
  { id: "dusk", name: "Dusk", stops: ["#312e81", "#6d28d9", "#be185d"] },
  { id: "deep-sea", name: "Deep sea", stops: ["#020617", "#0c4a6e", "#134e4a"] },
  { id: "slate-mist", name: "Slate mist", stops: ["#f1f5f9", "#cbd5e1", "#e2e8f0"] },
  { id: "ember-glow", name: "Ember glow", stops: ["#431407", "#9a3412", "#f59e0b"] },
];

export const PATTERNS: Array<{ id: string; name: string }> = [
  { id: "grid", name: "Grid" },
  { id: "dots", name: "Dots" },
  { id: "noise", name: "Noise" },
];

/** CSS `background` shorthand for the non-image types. Patterns use the theme's line colour. */
export function backgroundCss(bg: BackgroundConfig): string | null {
  if (bg.type === "ambient") return AMBIENT_CSS;
  switch (bg.type) {
    case "color":
      return bg.value ?? null;
    case "gradient": {
      const g = GRADIENTS.find((x) => x.id === bg.value);
      return g ? `linear-gradient(135deg, ${g.stops.join(", ")})` : null;
    }
    case "pattern":
      if (bg.value === "grid") return "linear-gradient(var(--line) 1px, transparent 1px) 0 0 / 28px 28px, linear-gradient(90deg, var(--line) 1px, transparent 1px) 0 0 / 28px 28px, var(--canvas)";
      if (bg.value === "dots") return "radial-gradient(var(--line-strong) 1px, transparent 1.5px) 0 0 / 18px 18px, var(--canvas)";
      if (bg.value === "noise") return "var(--bg-noise), var(--canvas)"; // --bg-noise: appearance.css (no url() in stored values)
      return null;
    default:
      return null;
  }
}

/** The colours that can sit under text for a background (images: assume pure black and pure white). */
/** The built-in glow of glass presets: two soft radial lights over the canvas. */
export const AMBIENT_CSS =
  "radial-gradient(60% 55% at 0% 0%, var(--glass-ambient-1), transparent 70%), radial-gradient(60% 55% at 100% 100%, var(--glass-ambient-2), transparent 70%), var(--canvas)";

export function worstCaseColors(bg: BackgroundConfig, canvas: string, lineStrong: string): string[] {
  if (bg.type === "color" && bg.value) return [bg.value];
  if (bg.type === "gradient") return GRADIENTS.find((x) => x.id === bg.value)?.stops ?? [canvas];
  if (bg.type === "pattern") return bg.value === "noise" ? [canvas, "#808080"] : [canvas, lineStrong];
  if (bg.type === "image") return ["#000000", "#ffffff"];
  return [canvas];
}

const toRgb = (c: string): RGB => parseColor(c)?.rgb ?? hexToRgb("#808080");

/** Smallest scrim opacity (0..1) keeping `text` at >= `min` contrast over every colour in `under`. */
export function requiredScrim(text: string, canvas: string, under: string[], min = 4.5, layer?: string): number {
  const top = layer ? parseColor(layer) : null;
  const ok = (a: number) => under.every((u) => {
    const backdrop = composite({ rgb: toRgb(canvas), alpha: a }, toRgb(u));
    return contrastRatio(toRgb(text), top ? composite(top, backdrop) : backdrop) >= min;
  });
  if (ok(0)) return 0;
  let lo = 0, hi = 1;
  for (let i = 0; i < 20; i++) { const mid = (lo + hi) / 2; if (ok(mid)) hi = mid; else lo = mid; }
  return Math.ceil(hi * 100) / 100;
}

export function effectiveScrim(bg: BackgroundConfig, tokens: Record<string, string>): number {
  if (bg.type === "none" || bg.type === "ambient") return 0; // the ambient glow is validated with the preset
  // Dark hairlines are translucent: measure the colour they produce on the canvas.
  const hairline = rgbToHex(composite(parseColor(tokens["line-strong"]) ?? parseColor("#808080")!, toRgb(tokens.canvas)));
  const under = worstCaseColors(bg, tokens.canvas, hairline);
  // Glass panels let the backdrop through, so their muted text has to be covered too.
  const glass = !!tokens["glass-blur"] && tokens["glass-blur"] !== "0px";
  const need = glass
    ? requiredScrim(tokens["fg-muted"], tokens.canvas, under, 4.5, tokens["glass-bg"])
    : requiredScrim(tokens["fg-secondary"], tokens.canvas, under);
  return Math.max(bg.dim / 100, need);
}

// ─────────────────────────── uploaded image (IndexedDB) ───────────────────────────
export const MAX_INPUT_BYTES = 5 * 1024 * 1024;
export const MAX_WIDTH = 1920;
export const ACCEPTED_TYPES = ["image/png", "image/jpeg", "image/webp"];

export function validateImageFile(file: { type: string; size: number }): string | null {
  if (!ACCEPTED_TYPES.includes(file.type)) return "Use a PNG, JPG or WebP image.";
  if (file.size > MAX_INPUT_BYTES) return "Images must be 5 MB or smaller.";
  return null;
}

export function scaledSize(w: number, h: number, max = MAX_WIDTH) {
  if (w <= max) return { width: w, height: h };
  return { width: max, height: Math.round((h * max) / w) };
}

/** Downscales and re-encodes to WebP on a canvas. This also drops EXIF and other metadata. */
export async function processImage(file: File): Promise<Blob> {
  const error = validateImageFile(file);
  if (error) throw new Error(error);
  const bitmap = await createImageBitmap(file);
  const { width, height } = scaledSize(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/webp", 0.8));
  if (!blob) throw new Error("This image could not be processed.");
  return blob;
}

const DB = "mantraassist-theme", STORE = "background", KEY = "image";

function withStore<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(DB, 1);
    open.onupgradeneeded = () => open.result.createObjectStore(STORE);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction(STORE, mode);
      const req = run(tx.objectStore(STORE));
      tx.oncomplete = () => { db.close(); resolve(req.result as T); };
      tx.onabort = tx.onerror = () => { db.close(); reject(tx.error); };
    };
  });
}

export const saveImage = (blob: Blob, key = KEY) => withStore<void>("readwrite", (s) => s.put(blob, key));
export const loadImage = (key = KEY) => withStore<Blob | undefined>("readonly", (s) => s.get(key)).catch(() => undefined);
export const deleteImage = (key = KEY) => withStore<void>("readwrite", (s) => s.delete(key)).catch(() => undefined);
