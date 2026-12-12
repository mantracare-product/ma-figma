/** Resolved token maps per preset x mode, as written to tokens.css. */
import fs from "node:fs";
import { buildTokens, REGISTRY, type TokenMap, type Mode } from "../../src/theme/tokens";
import { PRESETS } from "../../src/theme/presets";
import { classic } from "../../src/theme/presets/classic";

const twCss = fs.readFileSync("node_modules/tailwindcss/theme.css", "utf8");
const TW: Record<string, string> = {};
for (const m of twCss.matchAll(/--color-([a-z]+-\d+):\s*(oklch\([^)]+\))/g)) TW[m[1]] = m[2];

export function resolveValue(v: string): string {
  if (v.startsWith("tw:")) {
    const r = TW[v.slice(3)];
    if (!r) throw new Error(`Unknown Tailwind colour ${v}`);
    return r;
  }
  return v;
}

/** Classic light: derived defaults, then registry (exact original colours), then pinned semantics. */
export function classicLightTokens(): TokenMap {
  const t = buildTokens(classic, "light");
  for (const [k, v] of Object.entries(REGISTRY)) t[k] = resolveValue(v);
  for (const [k, v] of Object.entries(classic.exactLight ?? {})) t[k] = resolveValue(v);
  return t;
}

export function presetModeTokens(presetId: string, mode: Mode): TokenMap {
  if (presetId === "classic" && mode === "light") return classicLightTokens();
  const p = PRESETS.find((x) => x.id === presetId)!;
  return buildTokens(p, mode);
}

