#!/usr/bin/env node
/**
 * Guard against regressions (npm run check:colors). Fails when:
 *   1. a file gains hardcoded colours (palette utilities, bg-white, arbitrary/literal hex) beyond the
 *      recorded allowlist (scripts/theme/color-allowlist.json: third-party brand colours, data, etc.);
 *   2. a utility references a theme token that does not exist (it would silently render nothing).
 * After intentionally removing colours (or adding a justified one): node scripts/theme/check-hardcoded-colors.mjs --update
 */
import fs from "node:fs";
import { listSourceFiles, UTIL_RE, HEX_RE, PROPS } from "./colors-lib.mjs";

const ALLOW = "scripts/theme/color-allowlist.json";
const files = listSourceFiles().filter((f) => !f.startsWith("src/theme/"));
const counts = {};
for (const f of files) {
  const s = fs.readFileSync(f, "utf8");
  const n = [...s.matchAll(UTIL_RE)].length + [...s.matchAll(HEX_RE)].length;
  if (n) counts[f] = n;
}

const defined = new Set();
for (const css of ["src/styles/tokens.css", "src/styles/theme.css"]) {
  for (const m of fs.readFileSync(css, "utf8").matchAll(/--color-([a-z0-9-]+)\s*:/g)) defined.add(m[1]);
}
const TOKEN_UTIL = new RegExp(String.raw`(?<![\w-])(?:[\w-]+(?:\[[^\]\s]*\])?:)*(?:${PROPS})-((?:surface|canvas|line|fg|emphasis|neutral-solid|brand|table|sidebar|selection|scrim|primary|success|danger|warning|info|accent)(?:-[a-z0-9]+)*)(?![\w-])`, "g");
const unknown = [];
for (const f of files) {
  for (const m of fs.readFileSync(f, "utf8").matchAll(TOKEN_UTIL)) if (!defined.has(m[1])) unknown.push(`${f}: ${m[0]}`);
}

if (process.argv.includes("--update")) {
  fs.writeFileSync(ALLOW, JSON.stringify(counts, null, 2) + "\n");
  console.log(`allowlist updated: ${Object.values(counts).reduce((a, b) => a + b, 0)} occurrences in ${Object.keys(counts).length} files`);
} else {
  const allow = JSON.parse(fs.readFileSync(ALLOW, "utf8"));
  const over = Object.entries(counts).filter(([f, n]) => n > (allow[f] ?? 0));
  for (const [f, n] of over) console.error(`NEW hardcoded colour(s): ${f} has ${n}, allowed ${allow[f] ?? 0}. Use a theme token (see DESIGN.md §9).`);
  for (const u of unknown) console.error(`UNKNOWN theme token utility: ${u}`);
  if (over.length || unknown.length) process.exit(1);
  console.log(`check:colors OK (${Object.values(counts).reduce((a, b) => a + b, 0)} allowlisted occurrences, 0 new, 0 unknown tokens)`);
}
