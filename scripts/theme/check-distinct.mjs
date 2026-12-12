/**
 * Fails when two presets would read as the same product (npm run check:theme-distinct).
 * Calibrated so that the two look-alike pairs reported by review (Midnight/Noir and Crystal/Slate
 * light) fail and the rest pass. A pair is too similar when:
 *   - their actions look the same (primary) and their surfaces nearly do;
 *   - both are true-black themes with the same action colour;
 *   - one is a glass theme whose surfaces cannot be told apart from the other's.
 * Distances are OKLab.
 */
import { presetModeTokens } from "./resolve";
import { PRESETS, presetModes } from "../../src/theme/presets";
import { sidebarTokens } from "../../src/theme/tokens";
import { parseColor, composite, rgbToOklab } from "../../src/theme/color";

export const LIMITS = { primary: 0.09, surface: 0.035, glassSurface: 0.012, trueBlack: 0.12 };

function lab(value, under) {
  const c = parseColor(value);
  return rgbToOklab(composite(c, under));
}
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

function signature(p, mode) {
  const t = presetModeTokens(p.id, mode);
  const chrome = sidebarTokens(p, mode) ?? t;
  const canvas = parseColor(t.canvas).rgb;
  const tinted = p.glass ? composite(parseColor(t["glass-ambient-2"]), canvas) : canvas;
  const s = (v) => lab(v, canvas);
  return {
    // The canvas counts twice: it is the largest area on screen.
    surfaces: [lab(t.canvas, canvas), lab(t.canvas, canvas), rgbToOklab(tinted), s(t.surface), s(chrome["sidebar-bg"]), s(chrome["sidebar-bg"]), s(t["table-header-from"])],
    primary: s(t.primary),
    canvasL: s(t.canvas)[0],
    glass: !!p.glass,
  };
}
const mean = (a, b) => a.reduce((n, x, i) => n + dist(x, b[i]), 0) / a.length;

export function matrix(mode) {
  const list = PRESETS.filter((p) => presetModes(p).includes(mode)).map((p) => [p.id, signature(p, mode)]);
  const out = [];
  list.forEach(([a, sa], i) => list.slice(i + 1).forEach(([b, sb]) => {
    out.push({ a, b, surface: mean(sa.surfaces, sb.surfaces), primary: dist(sa.primary, sb.primary), black: sa.canvasL < LIMITS.trueBlack && sb.canvasL < LIMITS.trueBlack, glass: sa.glass || sb.glass });
  }));
  return out;
}
export const isDistinct = ({ surface, primary, black, glass }) =>
  !((primary < LIMITS.primary && (surface < LIMITS.surface || black)) || (glass && surface < LIMITS.glassSurface));

// Tests import this module; DISTINCT_LIB skips the report.
if (!process.env.DISTINCT_LIB) {
let failed = 0;
for (const mode of ["light", "dark"]) {
  const rows = matrix(mode);
  console.log(`\n${mode}: closest pairs (surface / primary distance)`);
  for (const r of [...rows].sort((x, y) => x.surface + x.primary / 4 - (y.surface + y.primary / 4)).slice(0, 8)) console.log(`  ${r.a.padEnd(8)} ${r.b.padEnd(8)} ${r.surface.toFixed(3)} / ${r.primary.toFixed(3)}`);
  for (const r of rows.filter((r) => !isDistinct(r))) { failed++; console.log(`  TOO SIMILAR: ${r.a} and ${r.b} (${r.surface.toFixed(3)} / ${r.primary.toFixed(3)})`); }
}
if (failed) { console.error(`${failed} pair(s) too similar.`); process.exit(1); }
console.log("All presets are distinct.");
}
