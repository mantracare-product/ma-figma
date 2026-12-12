// Shared scanning helpers for the theme tooling (audit, tokenize, check-hardcoded-colors).
import fs from "node:fs";
import path from "node:path";

export const SRC = "src";
// Marketing/landing pages carry their own brand styling and are not part of the themed app shell.
export const SKIP_DIRS = /pasted_text|landing_page|mantra_practice|__tests__/;

export function listSourceFiles(root = SRC) {
  const out = [];
  (function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      const norm = p.replace(/\\/g, "/");
      if (e.isDirectory()) { if (!SKIP_DIRS.test(norm)) walk(p); }
      else if (/\.(tsx|ts|jsx|js)$/.test(e.name) && !/\.test\.|\.d\.ts$/.test(e.name)) out.push(norm);
    }
  })(root);
  return out.sort();
}

export const PROPS = "bg|text|border|border-t|border-r|border-b|border-l|border-x|border-y|from|via|to|ring|ring-offset|divide|placeholder|fill|stroke|outline|decoration|caret|accent|shadow";
export const FAMILIES = "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose";
// Colour utility, with optional variant chain and opacity. Group 1 = variants, 2 = prop, 3 = colour, 4 = opacity.
export const UTIL_RE = new RegExp(
  String.raw`(?<![\w-])((?:[\w-]+(?:\[[^\]\s]*\])?:)*)(${PROPS})-((?:${FAMILIES})-(?:50|100|200|300|400|500|600|700|800|900|950)|white|black|\[#[0-9a-fA-F]{3,8}\])(?:\/(\d{1,3}|\[[\d.]+\]))?(?![\w\-\[])`,
  "g"
);
// Hex literal in inline styles / props / objects (not inside a Tailwind arbitrary value).
export const HEX_RE = /(?<![\w\[&#-])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3})(?![0-9a-fA-F\w])/g;
