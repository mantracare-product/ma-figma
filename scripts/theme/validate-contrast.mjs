/**
 * WCAG 2.2 contrast validator for every preset x mode (npm run check:theme, via vite-node).
 * Text pairs need 4.5:1, focus ring / control boundaries 3:1. Any violation fails the run.
 *
 * Exception: Classic light must stay pixel-identical to the pre-theming UI, so its existing
 * shortfalls are reported as LEGACY and do not fail the build.
 */
import { presetModeTokens } from "./resolve";
import { PRESETS, presetModes } from "../../src/theme/presets";
import { parseColor, composite, contrastRatio } from "../../src/theme/color";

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

let failed = 0;
for (const p of PRESETS) for (const mode of presetModes(p)) {
  const { checked, failures } = checkTokens(presetModeTokens(p.id, mode));
  const legacy = p.id === "classic" && mode === "light";
  console.log(`${p.id.padEnd(9)} ${mode.padEnd(5)} ${checked} pairs, ${failures.length} below minimum${legacy && failures.length ? " (LEGACY, allowed)" : ""}`);
  for (const f of failures) console.log(`    ${legacy ? "legacy" : "FAIL "} ${f.pair}: ${f.ratio} < ${f.min}`);
  if (!legacy) failed += failures.length;
}
if (failed) { console.error(`${failed} contrast violation(s).`); process.exit(1); }
console.log("All new preset/mode combinations meet WCAG 2.2 AA for the checked pairs.");
