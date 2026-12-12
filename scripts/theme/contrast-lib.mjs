import { parseColor, composite, contrastRatio, rgbToOklab, rgbToOklch } from "../../src/theme/color.ts";

/** [foreground token, background token, minimum]. */
export const PAIRS = [
  ...["fg", "fg-muted", "fg-subtle"].flatMap((f) => ["canvas", "surface", "surface-subtle"].map((b) => [f, b, 4.5])),
  ...["fg-soft", "fg-secondary", "fg-tertiary", "fg-display", "fg-body", "link", "brand-fg"].map((f) => [f, "surface", 4.5]),
  ["fg-muted", "surface-muted", 4.5], ["fg-muted", "surface-raised", 4.5], ["fg-muted", "surface-overlay", 4.5],
  ["placeholder", "input-bg", 4.5],
  ["fg-on-primary", "primary", 4.5], ["fg-on-secondary", "secondary", 4.5],
  ["primary-subtle-fg", "primary-subtle-bg", 4.5], ["secondary-subtle-fg", "secondary-subtle-bg", 4.5],
  ...["success", "warning", "danger", "info"].flatMap((s) => [[`${s}-fg`, `${s}-bg`, 4.5], [`${s}-on-solid`, `${s}-solid`, 4.5]]),
  ...["primary", "success", "danger", "warning"].flatMap((t) => [[`${t}-fg-600`, "surface", 4.5], [`${t}-fg-700`, `${t}-50`, 4.5]]),
  ["sidebar-fg", "sidebar-bg", 4.5], ["sidebar-item-active-fg", "sidebar-item-active-bg", 4.5],
  ["table-header-fg", "table-header-from", 4.5], ["table-header-fg", "table-header-to", 4.5],
  ["table-header-fg", "table-header-strong", 4.5], ["table-header-fg", "table-header-navy", 4.5],
  ["fg-on-emphasis", "emphasis", 4.5], ["fg-on-emphasis", "brand-navy", 4.5],
  ["ring", "surface", 3], ["ring", "canvas", 3], ["primary-border", "surface", 3], ["control-border", "surface", 3],
  ["surface-spotlight-fg", "surface-spotlight", 4.5],
  ["panel-feature-fg", "panel-feature-bg", 4.5], ["chip-accent-fg", "chip-accent-bg", 4.5],
  ...[1, 2, 3, 4].map((n) => ["kpi-tile-fg", `kpi-tile-${n}`, 4.5]),
];

export function checkTokens(t) {
  const rgb = (name, under) => {
    const c = parseColor(t[name] ?? "");
    if (!c) return null;
    return c.alpha < 1 ? composite(c, under) : c.rgb;
  };
  const failures = [];
  let checked = 0;
  for (const [f, b, min] of PAIRS) {
    if (t[f] === undefined || t[b] === undefined) continue;
    const surface = rgb("surface", [1, 1, 1]);
    const bg = rgb(b, surface);
    const fg = bg && rgb(f, bg);
    if (!fg) continue;
    checked++;
    const ratio = contrastRatio(fg, bg);
    if (ratio < min) failures.push({ pair: `${f} on ${b}`, ratio: Math.round(ratio * 100) / 100, min });
  }
  return { checked, failures };
}

/** Alpha-composites a CSS colour over an opaque RGB backdrop. */
export function over(color, under) {
  const c = parseColor(color);
  return !c ? under : c.alpha < 1 ? composite(c, under) : c.rgb;
}

/**
 * Text on translucent surfaces, measured on the composited colour.
 * Ambient: canvas plus the brightest glow. Image: a white image behind the enforced scrim.
 */
export function checkGlass(t, { imageScrim } = {}) {
  const failures = [];
  let checked = 0;
  if (!t["glass-blur"] || t["glass-blur"] === "0px") return { checked, failures };
  const canvas = over(t.canvas, [1, 1, 1]);
  const ambient = over(t["glass-ambient-1"], canvas);
  const cases = [
    ["glass-bg over ambient", over(t["glass-bg"], ambient), ["fg", "fg-muted", "fg-subtle", "link"]],
    ["glass-bg-strong over ambient", over(t["glass-bg-strong"], ambient), ["fg", "fg-muted", "fg-subtle", "link"]],
    ["sidebar item on glass", over(t["sidebar-item-active-bg"], over(t["glass-bg"], ambient)), ["sidebar-item-active-fg"]],
  ];
  if (imageScrim !== undefined) {
    const image = composite({ rgb: canvas, alpha: imageScrim }, [1, 1, 1]);
    cases.push(["glass-bg over bright image", over(t["glass-bg"], image), ["fg", "fg-muted"]]);
    cases.push(["glass-bg-strong over bright image", over(t["glass-bg-strong"], image), ["fg", "fg-muted"]]);
  }
  for (const [name, bg, texts] of cases) {
    for (const f of texts) {
      checked++;
      const ratio = contrastRatio(over(t[f], bg), bg);
      if (ratio < 4.5) failures.push({ pair: `${f} on ${name}`, ratio: Math.round(ratio * 100) / 100, min: 4.5 });
    }
  }
  return { checked, failures };
}

/** Tokens that paint areas larger than a button: tints, surfaces, chart and tile fills. */
export const LARGE_FILL = /^(canvas|surface(-[a-z]+)*|card(-bg)?|input-bg|header-bg|sidebar-bg|table-header-(from|to|strong|navy)|table-row-(hover|selected)|selection|kpi-tile-\d|chart-\d|series-\d|[a-z-]+-bg|[a-z]+(-[a-z]+)*-(50|100|200))$/;
export const COMFORT = { any: 0.2, largeFill: 0.16 };
/** Least OKLCH hue distance (degrees) between the action colour and the success status. */
export const STATUS_HUE_GAP = 25;

/** Visual comfort (Volt): no token above 0.20 chroma, large fills at most 0.16, success unlike primary. */
export function checkComfort(t) {
  const failures = [];
  let checked = 0;
  const lch = (v) => { const c = parseColor(v ?? ""); return c && rgbToOklch(c.rgb); };
  for (const [name, value] of Object.entries(t)) {
    const c = lch(value);
    if (!c) continue;
    checked++;
    const max = LARGE_FILL.test(name) ? COMFORT.largeFill : COMFORT.any;
    if (c.c > max) failures.push({ pair: `${name} chroma`, ratio: Math.round(c.c * 1000) / 1000, max });
  }
  const [a, b] = [lch(t.primary), lch(t["success-solid"])];
  if (a && b) {
    checked++;
    const gap = Math.abs(((a.h - b.h + 540) % 360) - 180);
    if (gap < STATUS_HUE_GAP) failures.push({ pair: "success-solid hue vs primary", ratio: Math.round(gap), min: STATUS_HUE_GAP });
  }
  return { checked, failures };
}

/** Adjacent surfaces in a dark theme must be a visible lightness step apart. */
export const LADDER = [["canvas", "surface-subtle"], ["surface-subtle", "surface"], ["surface", "surface-muted"], ["surface-overlay", "surface-strong"], ["surface", "table-header-from"]];
export const MIN_STEP = 0.03;

export function checkLadder(t) {
  const failures = [];
  let checked = 0;
  const L = (name) => rgbToOklab(over(t[name], [0, 0, 0]))[0];
  for (const [under, above] of LADDER) {
    checked++;
    const step = L(above) - L(under);
    if (step < MIN_STEP) failures.push({ pair: `${above} above ${under} (lightness step)`, ratio: Math.round(step * 1000) / 1000, min: MIN_STEP });
  }
  for (const [f, b, min] of [...["fg", "fg-muted", "fg-subtle", "link"].flatMap((f) => ["surface-muted", "surface-strong"].map((b) => [f, b, 4.5])), ["control-border", "surface-strong", 3]]) {
    checked++;
    const bg = over(t[b], [0, 0, 0]);
    const ratio = contrastRatio(over(t[f], bg), bg);
    if (ratio < min) failures.push({ pair: `${f} on ${b}`, ratio: Math.round(ratio * 100) / 100, min });
  }
  return { checked, failures };
}
