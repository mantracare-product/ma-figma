#!/usr/bin/env node
/**
 * Generates src/styles/dark-compat.css.
 *
 * Why: the app historically hardcodes colours (bg-white, text-slate-900, bg-[#fafafa], inline
 * style hex) in ~290 components instead of using the semantic tokens. Rewriting all of them
 * is out of scope for a presentation-only PR, so for dark mode we remap the colour utilities
 * that actually occur in the source onto a dark ramp. Everything is scoped to `.dark` and to
 * `@media screen`, so light mode and printed output are byte-for-byte unchanged.
 *
 * New code should use the semantic tokens (bg-background, bg-card, text-foreground,
 * border-border, ...) which need no remapping. Re-run after adding colour utilities:
 *   node scripts/theme/gen-dark-compat.mjs
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = "src";
const OUT = "src/styles/dark-compat.css";
const SKIP_DIRS = /pasted_text|landing_page|mantra_practice/; // marketing pages have their own theming

// ───────────────────────── colour helpers ─────────────────────────
const hex2rgb = (h) => {
  h = h.replace("#", "");
  if (h.length === 3) h = [...h].map((c) => c + c).join("");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
};
const rgb2hsl = ([r, g, b]) => {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  const d = max - min;
  if (!d) return [0, 0, l];
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
};
const hsl2hex = (h, s, l) => {
  s = Math.max(0, Math.min(1, s)); l = Math.max(0, Math.min(1, l));
  const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return "#" + [f(0), f(8), f(4)].map((v) => Math.round(v * 255).toString(16).padStart(2, "0")).join("");
};

const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
// approximate lightness of each Tailwind step (used to bucket arbitrary hex values)
const STEP_L = { 50: 0.97, 100: 0.94, 200: 0.88, 300: 0.78, 400: 0.66, 500: 0.55, 600: 0.47, 700: 0.4, 800: 0.3, 900: 0.2, 950: 0.1 };
const stepForLightness = (l) => {
  if (l >= 0.995) return "white";
  if (l <= 0.02) return "black";
  let best = 50, bd = 9;
  for (const s of STEPS) { const d = Math.abs(STEP_L[s] - l); if (d < bd) { bd = d; best = s; } }
  return best;
};
const FAMILY_HUE = { red: 0, orange: 25, amber: 40, yellow: 50, lime: 85, green: 142, emerald: 160, teal: 173, cyan: 188, sky: 200, blue: 217, indigo: 239, violet: 258, purple: 271, fuchsia: 292, pink: 330, rose: 350 };
const NEUTRALS = new Set(["slate", "gray", "zinc", "neutral", "stone"]);

// Dark ramps for neutrals, per role. Chosen so text >= 4.5:1 on #1E293B / #273449 and borders stay subtle.
const N_BG = { white: "#1e293b", 50: "#182133", 100: "#243044", 200: "#2f3c51", 300: "#3a4960", 400: "#475569", 500: "#51607a", 600: "#5b6b86", 700: "#475569", 800: "#3e4c63", 900: "#334155", 950: "#2b3648", black: "#0b1220" };
const N_BORDER = { white: "#1e293b", 50: "#222d3f", 100: "#273347", 200: "#334155", 300: "#41516a", 400: "#53637c", 500: "#64748b", 600: "#7a889f", 700: "#94a3b8", 800: "#a9b6c9", 900: "#b8c3d3", 950: "#cbd5e1", black: "#475569" };
const N_TEXT = { 300: "#6b7a90", 400: "#94a3b8", 500: "#a0aec0", 600: "#c3cedc", 700: "#cbd5e1", 800: "#e2e8f0", 900: "#f1f5f9", 950: "#f8fafc", black: "#f8fafc" };

function chromatic(role, hue, sat, step) {
  const s = Math.min(Math.max(sat, 0.3), 0.85);
  if (role === "bg") {
    if (step === "white" || step === 50) return hsl2hex(hue, 0.45, 0.16);
    if (step === 100) return hsl2hex(hue, 0.45, 0.2);
    if (step === 200) return hsl2hex(hue, 0.4, 0.26);
    if (step === 300) return hsl2hex(hue, 0.4, 0.34);
    if (typeof step === "number" && step >= 800) return hsl2hex(hue, 0.45, 0.22);
    return null; // 400-700: vivid fills keep their colour (white text on them stays readable)
  }
  if (role === "text") {
    if (step === 500) return hsl2hex(hue, 0.8, 0.68);
    if (step === 600) return hsl2hex(hue, 0.8, 0.7);
    if (step === 700) return hsl2hex(hue, 0.8, 0.72);
    if (step === 800) return hsl2hex(hue, 0.75, 0.76);
    if (step === 900 || step === 950 || step === "black") return hsl2hex(hue, 0.7, 0.8);
    return null;
  }
  // border / ring / outline
  if (step === 50 || step === 100 || step === "white") return hsl2hex(hue, 0.35, 0.22);
  if (step === 200) return hsl2hex(hue, 0.35, 0.3);
  if (step === 300) return hsl2hex(hue, 0.4, 0.38);
  if (typeof step === "number" && step >= 700) return hsl2hex(hue, 0.6, 0.55);
  return null;
}

/** Returns a dark-mode hex for (role, family, step) or null when the colour should stay as is. */
function mapNamed(role, family, step) {
  if (family === "white") return role === "bg" ? N_BG.white : role === "border" ? N_BORDER.white : null; // white text stays white
  if (family === "black") return role === "bg" ? N_BG.black : role === "border" ? N_BORDER.black : N_TEXT.black;
  if (NEUTRALS.has(family)) {
    const t = role === "bg" ? N_BG : role === "border" ? N_BORDER : N_TEXT;
    return t[step] ?? null;
  }
  const hue = FAMILY_HUE[family];
  return hue === undefined ? null : chromatic(role, hue, 0.75, step);
}
function mapHex(role, hex) {
  const rgb = hex2rgb(hex);
  const [h, s, l] = rgb2hsl(rgb);
  const step = stepForLightness(l);
  if (s < 0.12) {
    const t = role === "bg" ? N_BG : role === "border" ? N_BORDER : N_TEXT;
    return t[step] ?? null;
  }
  return chromatic(role, h, s, step);
}

// ───────────────────────── scan sources ─────────────────────────
const files = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) { if (!SKIP_DIRS.test(p.replace(/\\/g, "/"))) walk(p); }
    else if (/\.tsx$/.test(e.name)) files.push(p);
  }
})(ROOT);

const FAMILIES = "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose";
const PROPS = "bg|text|border|border-t|border-r|border-b|border-l|border-x|border-y|from|via|to|ring|divide|placeholder|fill|stroke|outline|decoration|caret";
const COLOR = `(?:white|black|(?:${FAMILIES})-(?:50|100|200|300|400|500|600|700|800|900|950)|\\[#[0-9a-fA-F]{3,8}\\])`;
const classRe = new RegExp(`(?:^|[\\s"'\`{(])((?:[a-z0-9\\-\\[\\]=_]+:)*)(${PROPS})-(${COLOR})(?:\\/(\\d{1,3}))?(?=[\\s"'\`})]|$)`, "g");

const found = new Map(); // full class -> {variants, prop, color, alpha}
const inline = new Map(); // `${prop}|${rgb}` -> count
const svgAttrs = new Map();
for (const f of files) {
  const src = fs.readFileSync(f, "utf8");
  for (const m of src.matchAll(classRe)) {
    const [, variants, prop, color, alpha] = m;
    const cls = `${variants}${prop}-${color}${alpha ? "/" + alpha : ""}`;
    if (!found.has(cls)) found.set(cls, { variants, prop, color, alpha });
  }
  for (const m of src.matchAll(/\b(backgroundColor|background|color|borderColor|border|borderTop|borderBottom|borderLeft|borderRight)\s*:\s*["'`](?:\d+px solid |1px solid )?(#[0-9a-fA-F]{3,6})["'`]/g)) {
    const k = `${m[1]}|${m[2].toLowerCase()}`;
    inline.set(k, (inline.get(k) || 0) + 1);
  }
  for (const m of src.matchAll(/\b(stroke|fill)\s*(?:=\s*["{]*|:\s*)["'`](#[0-9a-fA-F]{3,6})["'`]/g)) {
    const k = `${m[1]}|${m[2].toLowerCase()}`;
    svgAttrs.set(k, (svgAttrs.get(k) || 0) + 1);
  }
}

// ───────────────────────── emit CSS ─────────────────────────
const esc = (c) => c.replace(/([^a-zA-Z0-9_-])/g, "\\$1");
const withAlpha = (hex, a) => {
  if (!a) return hex;
  const [r, g, b] = hex2rgb(hex);
  return `rgb(${r} ${g} ${b} / ${Number(a) / 100})`;
};
const MQ = { sm: "(min-width: 640px)", md: "(min-width: 768px)", lg: "(min-width: 1024px)", xl: "(min-width: 1280px)", "2xl": "(min-width: 1536px)" };
const PSEUDO = { hover: ":hover", focus: ":focus", "focus-visible": ":focus-visible", "focus-within": ":focus-within", active: ":active", disabled: ":disabled" };
const GROUP = { "group-hover": ":hover", "group-focus": ":focus", "group-focus-within": ":focus-within" };

function role(prop) {
  if (prop === "bg" || prop === "from" || prop === "via" || prop === "to") return "bg";
  if (prop === "text" || prop === "fill" || prop === "placeholder" || prop === "decoration" || prop === "caret" || prop === "accent") return "text";
  return "border"; // border*, ring, divide, outline, stroke
}
function declarations(prop, value) {
  switch (prop) {
    case "bg": return [`background-color: ${value}`];
    case "from": return [`--tw-gradient-from: ${value}`];
    case "via": return [`--tw-gradient-via: ${value}`];
    case "to": return [`--tw-gradient-to: ${value}`];
    case "text": return [`color: ${value}`];
    case "fill": return [`fill: ${value}`];
    case "stroke": return [`stroke: ${value}`];
    case "ring": return [`--tw-ring-color: ${value}`];
    case "outline": return [`outline-color: ${value}`];
    case "decoration": return [`text-decoration-color: ${value}`];
    case "caret": return [`caret-color: ${value}`];
    case "accent": return [`accent-color: ${value}`];
    case "border": return [`border-color: ${value}`];
    case "border-t": return [`border-top-color: ${value}`];
    case "border-r": return [`border-right-color: ${value}`];
    case "border-b": return [`border-bottom-color: ${value}`];
    case "border-l": return [`border-left-color: ${value}`];
    case "border-x": return [`border-left-color: ${value}`, `border-right-color: ${value}`];
    case "border-y": return [`border-top-color: ${value}`, `border-bottom-color: ${value}`];
    default: return [`border-color: ${value}`]; // divide, placeholder handled by selector
  }
}

const base = []; const media = { sm: [], md: [], lg: [], xl: [], "2xl": [] };
let emitted = 0, skippedVariants = 0;
const sorted = [...found.entries()].sort((a, b) => a[0].localeCompare(b[0]));
for (const [cls, { variants, prop, color, alpha }] of sorted) {
  const vs = variants ? variants.slice(0, -1).split(":") : [];
  let screen = null, pseudo = "", groupPseudo = "", pseudoEl = "", ok = true;
  for (const v of vs) {
    if (MQ[v]) screen = v;
    else if (PSEUDO[v]) pseudo += PSEUDO[v];
    else if (GROUP[v]) groupPseudo = GROUP[v];
    else if (v === "placeholder") pseudoEl = "::placeholder";
    else ok = false; // data-*, aria-*, peer-*, max-*, first/last, dark: ... not remapped
  }
  if (!ok) { skippedVariants++; continue; }
  let dark;
  if (color.startsWith("[#")) dark = mapHex(role(prop), color.slice(1, -1));
  else {
    const [fam, step] = color.includes("-") ? color.split("-") : [color, null];
    dark = mapNamed(role(prop), fam, step === null ? fam : Number(step));
  }
  if (!dark) continue;
  const value = withAlpha(dark, alpha);
  let sel = `.dark .${esc(cls)}`;
  if (groupPseudo) sel = `.dark .group${groupPseudo} .${esc(cls)}`;
  sel += pseudo;
  if (prop === "divide") sel += " > :not(:last-child)";
  const isPlaceholderProp = prop === "placeholder";
  if (isPlaceholderProp) sel += "::placeholder";
  else sel += pseudoEl;
  const decl = isPlaceholderProp ? [`color: ${value}`] : declarations(prop, value);
  const rule = `${sel} { ${decl.join("; ")}; }`;
  (screen ? media[screen] : base).push(rule);
  emitted++;
}

// inline styles (React serialises hex to rgb(); !important is required to beat the style attribute)
const inlineRules = [];
for (const [k] of [...inline.entries()].sort()) {
  const [prop, hex] = k.split("|");
  const [r, g, b] = hex2rgb(hex);
  const rgb = `rgb(${r}, ${g}, ${b})`;
  if (prop === "color") {
    const d = mapHex("text", hex); if (!d) continue;
    inlineRules.push(`.dark [style^="color: ${rgb}"], .dark [style*="; color: ${rgb}"] { color: ${d} !important; }`);
  } else if (prop === "backgroundColor" || prop === "background") {
    const d = mapHex("bg", hex); if (!d) continue;
    const cssProp = prop === "backgroundColor" ? "background-color" : "background";
    inlineRules.push(`.dark [style*="${cssProp}: ${rgb}"] { background-color: ${d} !important; }`);
  } else {
    const d = mapHex("border", hex); if (!d) continue;
    const cssProp = prop === "borderColor" ? "border-color" : prop.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase());
    const needle = prop === "borderColor" ? `${cssProp}: ${rgb}` : `solid ${rgb}`;
    inlineRules.push(`.dark [style*="${needle}"] { ${prop === "border" || prop === "borderColor" ? "border-color" : cssProp + "-color"}: ${d} !important; }`);
  }
}
const svgRules = [];
for (const [k] of [...svgAttrs.entries()].sort()) {
  const [attr, hex] = k.split("|");
  const [h, s, l] = rgb2hsl(hex2rgb(hex));
  if (s >= 0.12) continue; // chart series colours stay vivid
  const r = attr === "stroke" ? "border" : l > 0.75 ? "bg" : "text";
  const d = mapHex(r, hex); if (!d) continue;
  svgRules.push(`.dark [${attr}="${hex}" i] { ${attr}: ${d}; }`);
}

const header = `/* GENERATED by scripts/theme/gen-dark-compat.mjs — do not edit by hand.
 *
 * Dark-mode remap of hardcoded colour utilities, inline styles and SVG attributes.
 * Scoped to \`.dark\` and \`@media screen\`: light mode and print output are unchanged.
 * Prefer semantic tokens (bg-background, bg-card, text-foreground, border-border) in new code.
 * ${emitted} utility rules, ${inlineRules.length} inline-style rules, ${svgRules.length} svg rules (${skippedVariants} exotic variants left alone).
 */
`;
const manual = `
/* ── Hand-written: custom utilities, native controls, scrollbars, media ── */
.dark .glass-card { background: rgba(30, 41, 59, 0.7); border-color: rgba(51, 65, 85, 0.8); box-shadow: 0 4px 24px -2px rgba(0, 0, 0, 0.4); }
.dark .glass-subtle { background: rgba(30, 41, 59, 0.45); border-color: rgba(51, 65, 85, 0.6); }
.dark .glass-toolbar { background: rgba(30, 41, 59, 0.6); border-color: rgba(51, 65, 85, 0.7); }
.dark .glass-dropdown { background: rgba(30, 41, 59, 0.95); border-color: rgba(51, 65, 85, 0.8); box-shadow: 0 12px 36px -4px rgba(0, 0, 0, 0.5); }
.dark .bg-canvas { background-color: #0f172a; }
.dark .text-text-display { color: #f8fafc; }
.dark .text-text-body { color: #cbd5e1; }
.dark h1, .dark h2, .dark h3, .dark h4, .dark h5, .dark h6 { color: var(--foreground); }
.dark input:-webkit-autofill,
.dark input:-webkit-autofill:hover,
.dark input:-webkit-autofill:focus,
.dark input:-webkit-autofill:active {
  -webkit-box-shadow: 0 0 0 1000px #1e293b inset !important;
  -webkit-text-fill-color: #f1f5f9 !important;
  box-shadow: 0 0 0 1000px #1e293b inset !important;
}
.dark .scrollbar-thin-clean { scrollbar-color: rgba(148, 163, 184, 0.4) transparent; }
.dark ::placeholder { color: #8493a8; opacity: 1; }
.dark .text-primary { color: #7db3ff; }
.dark .text-error, .dark .text-destructive { color: #fca5a5; }
.dark img[data-keep-light], .dark [data-theme-preview] { filter: none; }
`;
const wrap = (q, rules) => (rules.length ? `\n@media ${q} {\n${rules.map((r) => "  " + r).join("\n")}\n}\n` : "");
let css = header + "\n@media screen {\n" + base.map((r) => "  " + r).join("\n") + "\n}\n";
for (const k of Object.keys(media)) css += wrap(`screen and ${MQ[k]}`, media[k]);
css += "\n@media screen {\n" + [...inlineRules, ...svgRules].map((r) => "  " + r).join("\n") + "\n}\n";
css += "\n@media screen {" + manual.split("\n").map((l) => (l ? "  " + l : l)).join("\n") + "}\n";
fs.writeFileSync(OUT, css);
console.log(`wrote ${OUT}: ${emitted} utility rules, ${inlineRules.length} inline, ${svgRules.length} svg; ${(css.length / 1024).toFixed(0)} KB`);
