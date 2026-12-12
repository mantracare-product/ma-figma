/**
 * WCAG 2.2 contrast validator for every preset x mode (npm run check:theme, via vite-node).
 * Text pairs need 4.5:1, focus ring / control boundaries 3:1. Any violation fails the run.
 *
 * Exception: Classic light must stay pixel-identical to the pre-theming UI, so its existing
 * shortfalls are reported as LEGACY and do not fail the build.
 */
import { presetModeTokens } from "./resolve";
import { PRESETS, presetModes } from "../../src/theme/presets";
import { checkTokens } from "./contrast-lib.mjs";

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
