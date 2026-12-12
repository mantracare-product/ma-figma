// Role-aware mapping from hardcoded colours to semantic tokens.
//
// A colour occurrence is classified by the CSS property it feeds (category) and by the colour
// itself (Tailwind family/step, white/black, or a literal hex that is matched to its nearest
// Tailwind colour). That yields a *base* token name, e.g.
//   text-slate-500  -> fg-muted          bg-white    -> surface
//   border-gray-200 -> line              bg-blue-50  -> primary-50
//   text-blue-600   -> primary-fg-600    text-[#64748b] -> fg-muted
// The Classic preset must render exactly as before, so a base token's Classic value is the colour
// that first claimed it (registry), and any other colour mapped to the same base gets a numbered
// Classic-fidelity variant (`fg-muted-alt`, `fg-muted-alt2`, ...). In every other preset a variant
// simply aliases its base token. "Exactly" = identical at 8-bit sRGB (<= 1/255 per channel, which
// covers the same colour written as hex vs OKLCH).
import fs from "node:fs";
import { parseColor, rgbToOklab, rgbToHex } from "../../src/theme/color.ts";

export const REGISTRY_PATH = "src/theme/generated/classic-light.json";

// ───────────── Tailwind v4 palette (the exact values the original utilities rendered) ─────────────
const twCss = fs.readFileSync("node_modules/tailwindcss/theme.css", "utf8");
export const TW = {}; // "slate-500" -> "oklch(...)"
for (const m of twCss.matchAll(/--color-([a-z]+-\d+):\s*(oklch\([^)]+\))/g)) TW[m[1]] = m[2];
TW.white = "#fff";
TW.black = "#000";

export const NEUTRALS = ["slate", "gray", "zinc", "neutral", "stone"];
export const TONES = {
  blue: "primary", emerald: "success", red: "danger", amber: "warning", sky: "info",
  green: "accent-green", rose: "accent-rose", orange: "accent-orange", yellow: "accent-yellow",
  lime: "accent-lime", teal: "accent-teal", cyan: "accent-cyan", indigo: "accent-indigo",
  violet: "accent-violet", purple: "accent-purple", fuchsia: "accent-fuchsia", pink: "accent-pink",
};
export const TONE_NAMES = [...new Set(Object.values(TONES))];
export const TONE_HUE_SOURCE = Object.fromEntries(Object.entries(TONES).map(([f, t]) => [t, f]));

// Category of a utility prefix: what the colour is used for.
export function categoryOf(prop) {
  if (/^(text|placeholder|fill|stroke|decoration|caret)$/.test(prop)) return "text";
  if (/^(border|border-[trblxy]|divide|ring|ring-offset|outline)$/.test(prop)) return "border";
  return "bg"; // bg, from/via/to, shadow, accent
}

// Neutral role names per category, by step.
const NEUTRAL_ROLE = {
  bg: { white: "surface", 50: "surface-subtle", 100: "surface-muted", 200: "surface-strong", 300: "surface-stronger", 400: "neutral-solid-muted", 500: "neutral-solid", 600: "neutral-solid-strong", 700: "emphasis-muted", 800: "emphasis-soft", 900: "emphasis", 950: "emphasis-deep", black: "scrim" },
  border: { white: "line-surface", 50: "line-faint", 100: "line-subtle", 200: "line", 300: "line-strong", 400: "line-stronger", 500: "line-max", 600: "neutral-solid-strong", 700: "emphasis-muted", 800: "emphasis-soft", 900: "emphasis", 950: "emphasis-deep", black: "scrim" },
  text: { white: "fg-on-emphasis", 50: "fg-on-emphasis-soft", 100: "fg-on-emphasis-soft", 200: "fg-on-emphasis-muted", 300: "fg-faint", 400: "fg-subtle", 500: "fg-muted", 600: "fg-tertiary", 700: "fg-secondary", 800: "fg-soft", 900: "fg", 950: "fg-max", black: null },
};

// Brand colours from DESIGN.md that have their own semantic token (category -> hex -> token).
const BRAND = {
  "#1456f0": { bg: "brand", border: "brand", text: "brand-fg" },
  "#fafafa": { bg: "canvas", border: "canvas", text: null },
  "#181e25": { bg: "brand-navy", border: "brand-navy", text: "fg-brand-navy" },
  "#2c3e50": { bg: "brand-navy-2", border: "brand-navy-2", text: "fg-brand-navy-2" },
  "#222222": { bg: null, border: null, text: "fg-display" },
  "#45515e": { bg: null, border: null, text: "fg-body" },
};

// Third-party brand colours (WhatsApp, Facebook, Google, Microsoft, card networks, ...) and
// Material-palette literals must never follow the app theme: they are excluded from mapping.
export const EXCLUDED_HEX = new Set([
  "#25d366", "#128c7e", "#075e54", "#00a884", "#008069", "#dcf8c6", "#d9fdd3", "#e5ddd5", "#e7fce3", "#111b21", "#667781", "#54656f", "#53bdeb", "#f0f2f5",
  "#1877f2", "#166fe5", "#4285f4", "#ea4335", "#fbbc05", "#34a853", "#1a73e8", "#1967d2", "#0078d4", "#2b78d4", "#1a1f71", "#006fcf", "#eb001b", "#f79e1b",
  "#635bff", "#2fc6f6", "#cc785c", "#0a66c2", "#1da1f2", "#ff0000", "#4a154b", "#2d8cff", "#e4405f", "#c13584", "#ff6000",
  "#e53935", "#d81b60", "#d84315", "#ff5722", "#c62828", "#6a1b9a", "#01579b", "#0277bd", "#00acc1", "#26c6da", "#ff7043", "#689f38", "#8d6e63",
  "#6d4c41", "#546e7a", "#3e2723", "#1a237e", "#311b92", "#4527a0", "#651fff", "#d500f9", "#ad1457", "#f57f17", "#ffb74d", "#ef9a9a", "#582c83",
  "#d4af37", "#b8941a", "#a3a38a", "#fad7c5", "#102014", "#18352a", "#214536", "#3a2a20", "#666666", "#2f2447", "#16213e", "#2b4b80",
]);

// ───────────── nearest Tailwind colour for literal hex ─────────────
// A colour matches a chromatic family when that is the closer match AND it is either clearly
// chromatic or a near-exact hit (pale tints such as #eff6ff = blue-50 have low absolute chroma).
// Otherwise it is a neutral role, so a dark navy like #384c60 is "emphasis", not "cyan".
const TW_LAB = Object.entries(TW).map(([k, v]) => [k, rgbToOklab(parseColor(v).rgb)]);
const isNeutralKey = (k) => k === "white" || k === "black" || NEUTRALS.includes(k.split("-")[0]);
export function nearestTailwind(hex) {
  if (EXCLUDED_HEX.has(hex.toLowerCase())) return null;
  const p = parseColor(hex);
  if (!p || p.alpha < 1) return null;
  const lab = rgbToOklab(p.rgb);
  const chroma = Math.hypot(lab[1], lab[2]);
  const near = { true: [null, Infinity], false: [null, Infinity] };
  for (const [k, l] of TW_LAB) {
    const d = Math.hypot(lab[0] - l[0], lab[1] - l[1], lab[2] - l[2]);
    const slot = near[isNeutralKey(k)];
    if (d < slot[1]) { slot[0] = k; slot[1] = d; }
  }
  const [cK, cD] = near.false, [nK, nD] = near.true;
  const chromatic = cD < nD && (chroma >= 0.045 || cD < 0.012);
  const [best, bd] = chromatic ? [cK, cD] : [nK, nD];
  return bd <= 0.045 ? best : null;
}

export function sameColor(a, b) {
  const A = parseColor(a), B = parseColor(b);
  if (!A || !B || A.alpha !== B.alpha) return false;
  return A.rgb.every((v, i) => Math.abs(Math.round(v * 255) - Math.round(B.rgb[i] * 255)) <= 1);
}

/** Base token for a colour key ("slate-500" | "white" | "#abcdef") in a category, or null. */
export function baseToken(category, colorKey) {
  let key = colorKey.toLowerCase();
  if (key.startsWith("#")) {
    if (key.length === 4) key = "#" + [...key.slice(1)].map((c) => c + c).join("");
    if (key.length !== 7) return null;
    if (BRAND[key]) return BRAND[key][category] ?? null;
    const near = nearestTailwind(key);
    if (!near) return null;
    return baseToken(category, near);
  }
  if (key === "white" || key === "black") return NEUTRAL_ROLE[category][key];
  const [family, step] = key.split("-");
  if (NEUTRALS.includes(family)) return NEUTRAL_ROLE[category][step] ?? null;
  const tone = TONES[family];
  if (!tone) return null;
  return category === "text" ? `${tone}-fg-${step}` : `${tone}-${step}`;
}

export function colorValue(colorKey) {
  if (colorKey.startsWith("#")) return colorKey.toLowerCase();
  return TW[colorKey] ?? null;
}

// ───────────── registry: token name -> Classic light value ─────────────
export function loadRegistry() {
  try { return JSON.parse(fs.readFileSync(REGISTRY_PATH, "utf8")); } catch { return {}; }
}
export function saveRegistry(reg) {
  fs.mkdirSync("src/theme/generated", { recursive: true });
  const sorted = Object.fromEntries(Object.entries(reg).sort(([a], [b]) => a.localeCompare(b)));
  fs.writeFileSync(REGISTRY_PATH, JSON.stringify(sorted, null, 2) + "\n");
}

// Canonical Classic value for a base token: the "home" colour (slate for neutrals, the tone's own
// family for chromatic tones). Claimed first so variants are stable regardless of scan order.
export function homeValue(base) {
  const special = { canvas: "#fafafa", brand: "#1456f0", "brand-fg": "#1456f0", "brand-navy": "#181e25", "brand-navy-2": "#2c3e50", "fg-brand-navy": "#181e25", "fg-brand-navy-2": "#2c3e50", "fg-display": "#222222", "fg-body": "#45515e", surface: TW.white, "line-surface": TW.white, "fg-on-emphasis": TW.white, scrim: TW.black };
  if (special[base]) return special[base];
  const m = base.match(/^(.*?)(?:-fg)?-(\d+)$/);
  if (m && TONE_HUE_SOURCE[m[1]]) return TW[`${TONE_HUE_SOURCE[m[1]]}-${m[2]}`];
  for (const cat of ["bg", "border", "text"]) {
    for (const [step, name] of Object.entries(NEUTRAL_ROLE[cat])) if (name === base) return TW[step === "white" || step === "black" ? step : `slate-${step}`];
  }
  return null;
}

/**
 * Resolves (category, colorKey) to a token name whose Classic value equals the colour, creating
 * a variant in the registry if needed. Returns null when the colour has no role.
 */
export function resolveToken(reg, category, colorKey) {
  const base = baseToken(category, colorKey);
  const value = colorValue(colorKey.toLowerCase().length === 4 && colorKey.startsWith("#") ? "#" + [...colorKey.slice(1).toLowerCase()].map((c) => c + c).join("") : colorKey);
  if (!base || !value) return null;
  if (!(base in reg)) {
    const home = homeValue(base);
    reg[base] = home ?? value;
  }
  if (sameColor(reg[base], value)) return base;
  for (let i = 1; i < 20; i++) {
    const name = i === 1 ? `${base}-alt` : `${base}-alt${i}`;
    if (!(name in reg)) { reg[name] = value; return name; }
    if (sameColor(reg[name], value)) return name;
  }
  return null;
}

export { rgbToHex };
