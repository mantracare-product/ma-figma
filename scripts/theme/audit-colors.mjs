#!/usr/bin/env node
// Phase-0 colour audit: counts hardcoded colour utilities / arbitrary hex / literal hex in src.
// Usage: node scripts/theme/audit-colors.mjs [--top=200] [--json=out.json]
import fs from "node:fs";
import { listSourceFiles, UTIL_RE, HEX_RE } from "./colors-lib.mjs";

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, "").split("=")));
const top = Number(args.top ?? 200);
const util = new Map(), hex = new Map();
let utilTotal = 0, hexTotal = 0, files = 0;
for (const f of listSourceFiles()) {
  const s = fs.readFileSync(f, "utf8");
  files++;
  for (const m of s.matchAll(UTIL_RE)) {
    const key = `${m[2]}-${m[3]}${m[4] ? "/" + m[4] : ""}`;
    util.set(key, (util.get(key) ?? 0) + 1); utilTotal++;
  }
  for (const m of s.matchAll(HEX_RE)) {
    const k = m[0].toLowerCase();
    hex.set(k, (hex.get(k) ?? 0) + 1); hexTotal++;
  }
}
const sorted = [...util].sort((a, b) => b[1] - a[1]);
const hsorted = [...hex].sort((a, b) => b[1] - a[1]);
console.log(`files=${files} utility occurrences=${utilTotal} (distinct ${util.size}) literal hex=${hexTotal} (distinct ${hex.size}) total=${utilTotal + hexTotal}`);
if (!args.quiet) {
  console.log("\n# top utilities"); for (const [k, n] of sorted.slice(0, top)) console.log(n.toString().padStart(5), k);
  console.log("\n# top literal hex"); for (const [k, n] of hsorted.slice(0, 60)) console.log(n.toString().padStart(5), k);
}
if (args.json) fs.writeFileSync(args.json, JSON.stringify({ utilTotal, hexTotal, util: sorted, hex: hsorted }, null, 1));
