/**
 * Colour maths for the theme system (pure, dependency-free, unit tested).
 * sRGB <-> linear <-> OKLab <-> OKLCH, WCAG 2.x contrast, gamut mapping and
 * OKLCH scale generation. Written in-house (no colour library) to keep the bundle small.
 */
export type RGB = [number, number, number]; // 0..1 sRGB (gamma-encoded)
export type OKLCH = { l: number; c: number; h: number }; // l 0..1, c >= 0, h degrees

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export function isHex(v: unknown): v is string {
  return typeof v === "string" && /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(v);
}

export function hexToRgb(hex: string): RGB {
  let h = hex.replace("#", "");
  if (h.length === 3 || h.length === 4) h = [...h].map((c) => c + c).join("");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as RGB;
}

export function rgbToHex(rgb: RGB): string {
  return "#" + rgb.map((v) => Math.round(clamp01(v) * 255).toString(16).padStart(2, "0")).join("");
}

const toLinear = (v: number) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
const toGamma = (v: number) => (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);

export function rgbToOklab([r, g, b]: RGB): [number, number, number] {
  const R = toLinear(r), G = toLinear(g), B = toLinear(b);
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/** OKLab -> linear sRGB (unclamped; may be out of gamut). */
function oklabToLinear([L, a, b]: [number, number, number]): RGB {
  const l = Math.pow(L + 0.3963377774 * a + 0.2158037573 * b, 3);
  const m = Math.pow(L - 0.1055613458 * a - 0.0638541728 * b, 3);
  const s = Math.pow(L - 0.0894841775 * a - 1.291485548 * b, 3);
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

export function rgbToOklch(rgb: RGB): OKLCH {
  const [l, a, b] = rgbToOklab(rgb);
  const c = Math.sqrt(a * a + b * b);
  let h = (Math.atan2(b, a) * 180) / Math.PI;
  if (h < 0) h += 360;
  return { l, c, h: c < 1e-4 ? 0 : h };
}

function oklchToLinear({ l, c, h }: OKLCH): RGB {
  const r = (h * Math.PI) / 180;
  return oklabToLinear([l, c * Math.cos(r), c * Math.sin(r)]);
}

const inGamut = (lin: RGB) => lin.every((v) => v >= -1e-4 && v <= 1 + 1e-4);

/** OKLCH -> sRGB, reducing chroma (keeping L and h) until the colour fits the sRGB gamut. */
export function oklchToRgb(color: OKLCH): RGB {
  let lin = oklchToLinear(color);
  if (!inGamut(lin)) {
    let lo = 0, hi = color.c;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (inGamut(oklchToLinear({ ...color, c: mid }))) lo = mid; else hi = mid;
    }
    lin = oklchToLinear({ ...color, c: lo });
  }
  return lin.map((v) => clamp01(toGamma(clamp01(v)))) as RGB;
}

export const oklchToHex = (c: OKLCH) => rgbToHex(oklchToRgb(c));
export const hexToOklch = (hex: string) => rgbToOklch(hexToRgb(hex));

/** Parses `#hex`, `rgb()/rgba()` and `oklch(L% C H)` strings (the forms the theme files use). Returns null otherwise. */
export function parseColor(input: string): { rgb: RGB; alpha: number } | null {
  const s = input.trim().toLowerCase();
  if (/^#[0-9a-f]{3,8}$/.test(s)) {
    let h = s.slice(1);
    if (h.length === 3 || h.length === 4) h = [...h].map((c) => c + c).join("");
    const rgb = hexToRgb("#" + h.slice(0, 6));
    return { rgb, alpha: h.length === 8 ? parseInt(h.slice(6), 16) / 255 : 1 };
  }
  let m = s.match(/^rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/);
  if (m) {
    const a = m[4] ? (m[4].endsWith("%") ? parseFloat(m[4]) / 100 : parseFloat(m[4])) : 1;
    return { rgb: [+m[1] / 255, +m[2] / 255, +m[3] / 255], alpha: a };
  }
  m = s.match(/^oklch\(\s*([\d.]+)(%?)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+%?))?\s*\)$/);
  if (m) {
    const l = m[2] ? parseFloat(m[1]) / 100 : parseFloat(m[1]);
    const a = m[5] ? (m[5].endsWith("%") ? parseFloat(m[5]) / 100 : parseFloat(m[5])) : 1;
    return { rgb: oklchToRgb({ l, c: parseFloat(m[3]), h: parseFloat(m[4]) }), alpha: a };
  }
  if (s === "white") return { rgb: [1, 1, 1], alpha: 1 };
  if (s === "black") return { rgb: [0, 0, 0], alpha: 1 };
  if (s === "transparent") return { rgb: [0, 0, 0], alpha: 0 };
  return null;
}

/** Source-over composite of a (possibly translucent) colour onto an opaque backdrop. */
export function composite(fg: { rgb: RGB; alpha: number }, bg: RGB): RGB {
  return fg.rgb.map((v, i) => v * fg.alpha + bg[i] * (1 - fg.alpha)) as RGB;
}

export function relativeLuminance([r, g, b]: RGB): number {
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

/** WCAG 2.x contrast ratio between two opaque colours (1..21). */
export function contrastRatio(a: RGB, b: RGB): number {
  const la = relativeLuminance(a), lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

export function contrastHex(a: string, b: string): number {
  return contrastRatio(hexToRgb(a), hexToRgb(b));
}

/** Picks whichever of the candidates contrasts best with `bg` (used for --fg-on-primary). */
export function bestOn(bg: string, candidates: string[] = ["#ffffff", "#0b0f14"]): string {
  return candidates.reduce((best, c) => (contrastHex(c, bg) > contrastHex(best, bg) ? c : best), candidates[0]);
}

/**
 * Moves the OKLCH lightness of `color` (hue and chroma kept, chroma gamut-mapped) until it reaches
 * `min` contrast against `bg`. Direction is chosen by the backdrop: darker on light backdrops,
 * lighter on dark ones. Returns the original colour if it already passes.
 */
export function ensureContrast(color: string, bg: string, min = 4.5): string {
  if (contrastHex(color, bg) >= min) return color;
  const base = hexToOklch(color);
  const darken = relativeLuminance(hexToRgb(bg)) > 0.18;
  let lo = darken ? 0 : base.l, hi = darken ? base.l : 1;
  let best = darken ? "#000000" : "#ffffff";
  for (let i = 0; i < 28; i++) {
    const mid = (lo + hi) / 2;
    const cand = oklchToHex({ ...base, l: mid });
    if (contrastHex(cand, bg) >= min) {
      best = cand;
      if (darken) lo = mid; else hi = mid; // passes: move back toward the original lightness
    } else if (darken) hi = mid; else lo = mid;
  }
  return best;
}

export const SCALE_STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const;
export type ScaleStep = (typeof SCALE_STEPS)[number];
export type Scale = Record<ScaleStep, string>;

// Target OKLCH lightness per step, modelled on the Tailwind v4 ramps (perceptually even).
const STEP_L: Record<ScaleStep, number> = { 50: 0.975, 100: 0.945, 200: 0.89, 300: 0.81, 400: 0.71, 500: 0.62, 600: 0.54, 700: 0.47, 800: 0.4, 900: 0.34, 950: 0.26 };
// Chroma envelope: low at the extremes, peak around 500-600.
const STEP_C: Record<ScaleStep, number> = { 50: 0.08, 100: 0.18, 200: 0.36, 300: 0.62, 400: 0.86, 500: 1, 600: 1, 700: 0.92, 800: 0.8, 900: 0.66, 950: 0.52 };

/**
 * Generates an 11-step scale from one colour in OKLCH. The seed is pinned to the step whose target
 * lightness is closest, so the user's exact colour appears in the scale, and the other steps are
 * offset from it so the ramp stays even.
 */
export function generateScale(seedHex: string): { scale: Scale; seedStep: ScaleStep } {
  const seed = hexToOklch(seedHex);
  let seedStep: ScaleStep = 500;
  for (const s of SCALE_STEPS) if (Math.abs(STEP_L[s] - seed.l) < Math.abs(STEP_L[seedStep] - seed.l)) seedStep = s;
  const dl = seed.l - STEP_L[seedStep];
  const peakC = seed.c / Math.max(STEP_C[seedStep], 0.08);
  const scale = {} as Scale;
  for (const s of SCALE_STEPS) {
    if (s === seedStep) { scale[s] = rgbToHex(hexToRgb(seedHex)); continue; }
    // fade the lightness offset toward the ends so 50 stays near-white and 950 near-black
    const w = 1 - Math.min(1, Math.abs(SCALE_STEPS.indexOf(s) - SCALE_STEPS.indexOf(seedStep)) / 5);
    const l = Math.min(0.985, Math.max(0.18, STEP_L[s] + dl * w));
    scale[s] = oklchToHex({ l, c: Math.min(0.37, peakC * STEP_C[s]), h: seed.h });
  }
  return { scale, seedStep };
}

/** Mixes two hex colours in OKLab (t = share of b). */
export function mix(a: string, b: string, t: number): string {
  const A = rgbToOklab(hexToRgb(a)), B = rgbToOklab(hexToRgb(b));
  const lab = A.map((v, i) => v + (B[i] - v) * t) as [number, number, number];
  return rgbToHex(oklabToLinear(lab).map((v) => clamp01(toGamma(clamp01(v)))) as RGB);
}
