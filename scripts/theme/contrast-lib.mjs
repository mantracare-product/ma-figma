import { parseColor, composite, contrastRatio } from "../../src/theme/color.ts";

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
  ["ring", "surface", 3], ["ring", "canvas", 3], ["primary", "surface", 3], ["control-border", "surface", 3],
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
