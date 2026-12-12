/**
 * WCAG 2.2 contrast validator for every preset x mode (npm run check:theme, via vite-node).
 * Text pairs need 4.5:1, focus ring / control boundaries 3:1. Any violation fails the run.
 *
 * Exception: Classic light must stay pixel-identical to the pre-theming UI, so its existing
 * shortfalls are reported as LEGACY and do not fail the build.
 */
import { presetModeTokens } from "./resolve";
import { PRESETS, presetModes } from "../../src/theme/presets";
import { checkTokens, checkGlass, checkLadder, checkComfort } from "./contrast-lib.mjs";
import { sidebarTokens } from "../../src/theme/tokens";
import { effectiveScrim } from "../../src/theme/background";

let failed = 0;
for (const p of PRESETS) for (const mode of presetModes(p)) {
  const tokens = presetModeTokens(p.id, mode);
  const result = checkTokens(tokens);
  const glass = checkGlass(tokens, { imageScrim: effectiveScrim({ type: "image", blur: 0, dim: 0, glass: true }, tokens) });
  const panel = sidebarTokens(p, mode);
  const side = panel ? checkTokens(panel) : { checked: 0, failures: [] };
  const ladder = mode === "dark" ? checkLadder(tokens) : { checked: 0, failures: [] };
  const comfort = p.maxChroma ? [checkComfort(tokens), ...(panel ? [checkComfort(panel)] : [])] : [];
  for (const c of comfort) for (const f of c.failures) { failed++; console.log(`    FAIL  ${p.id} ${mode} comfort: ${f.pair} = ${f.ratio}`); }
  const checked = ladder.checked + result.checked + glass.checked + side.checked;
  const failures = [...ladder.failures, ...result.failures, ...glass.failures, ...side.failures.map((f) => ({ ...f, pair: `sidebar: ${f.pair}` }))];
  const legacy = p.id === "classic" && mode === "light";
  console.log(`${p.id.padEnd(9)} ${mode.padEnd(5)} ${checked} pairs, ${failures.length} below minimum${legacy && failures.length ? " (LEGACY, allowed)" : ""}`);
  for (const f of failures) console.log(`    ${legacy ? "legacy" : "FAIL "} ${f.pair}: ${f.ratio} < ${f.min}`);
  if (!legacy) failed += failures.length;
}
if (failed) { console.error(`${failed} contrast violation(s).`); process.exit(1); }
console.log("All new preset/mode combinations meet WCAG 2.2 AA for the checked pairs.");
