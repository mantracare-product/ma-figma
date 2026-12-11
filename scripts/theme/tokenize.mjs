#!/usr/bin/env node
/**
 * Codemod: replaces hardcoded colours with semantic theme tokens.
 *
 *   node scripts/theme/tokenize.mjs [--write] [--batch=<name>|--paths=a,b] [--verbose]
 *
 * Without --write it is a dry run that prints what would change. Only exact mappings are applied
 * (the Classic preset token value equals the original colour; see token-map.mjs), so the Classic
 * light theme renders identically. Unmappable colours are left untouched and listed.
 *
 * Handles: Tailwind colour utilities (any variant chain, opacity modifier, `!`), arbitrary hex
 * utilities (`bg-[#fafafa]`), and literal hex inside JSX `style={{ ... }}` objects
 * (-> `var(--token)`). SVG presentation attributes and data maps are deliberately left alone:
 * `var()` does not work in presentation attributes, and chart colours are themed at runtime.
 */
import fs from "node:fs";
import { listSourceFiles, UTIL_RE } from "./colors-lib.mjs";
import { categoryOf, resolveToken, loadRegistry, saveRegistry } from "./token-map.mjs";

const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v] = a.replace(/^--/, "").split("="); return [k, v ?? true]; }));

export const BATCHES = {
  shell: [
    "src/app/components/layout/", "src/app/components/ui/", "src/app/components/common/", "src/app/components/shared/",
    "src/app/components/ErrorBoundary.tsx", "src/app/components/StageProgressBar.tsx", "src/app/components/ThemeSwitcher.tsx",
    "src/app/components/fields/", "src/app/components/forms/", "src/app/components/help/", "src/app/components/activity/",
    "src/app/components/auth/", "src/app/components/figma/", "src/app/App.tsx", "src/app/routes.tsx",
  ],
  settings: ["src/app/components/settings/", "src/app/pages/settings/", "src/app/pages/Settings", "src/app/components/team/", "src/app/components/TeamMemberDrawer.tsx", "src/app/components/profile/", "src/app/pages/Profile"],
  crm: ["src/app/components/clients/", "src/app/components/contacts/", "src/app/pages/Clients", "src/app/pages/Contacts", "src/app/pages/Leads", "src/app/components/refer-earn/"],
  calls: ["src/app/components/telephony/", "src/app/pages/CallLogs", "src/app/pages/Calls", "src/app/components/reception/", "src/reception/", "src/app/components/ai/", "src/app/components/MiraMascot/"],
  deals: ["src/app/components/deals/", "src/app/pages/Deals", "src/app/components/process/", "src/app/pages/Process", "src/app/components/workflow/", "src/app/components/automation/", "src/app/pages/Automation", "src/app/components/tasks/", "src/app/pages/Tasks"],
  appointments: ["src/app/components/appointments/", "src/app/pages/Appointments", "src/app/components/clinical/", "src/app/components/scribe/", "src/app/pages/Scribe"],
  chats: ["src/app/components/chats/", "src/app/pages/Chats"],
  claims: ["src/app/components/claims/", "src/app/pages/Claims", "src/app/pages/claims/"],
  invoices: ["src/app/components/invoices/", "src/app/pages/Invoices", "src/app/components/billing/", "src/app/pages/Payments", "src/app/components/services/", "src/app/pages/Services"],
  reports: ["src/app/components/reports/", "src/app/pages/Reports", "src/app/pages/Overview", "src/app/pages/Dashboard"],
  admin: ["src/app/pages/admin/", "src/app/components/admin/", "src/app/pages/Admin", "src/app/pages/Users"],
  rest: [""], // everything that is left
};

const files = listSourceFiles().filter((f) => {
  if (args.paths) return String(args.paths).split(",").some((p) => f.startsWith(p));
  if (args.batch) return BATCHES[args.batch].some((p) => f.startsWith(p));
  return true;
}).filter((f) => !f.startsWith("src/theme/") && !f.endsWith("AppearanceSettings.tsx") && !f.includes("/theme-preview/"));

const reg = loadRegistry();
let converted = 0, skipped = 0, changedFiles = 0;
const unmapped = new Map();
const note = (k) => unmapped.set(k, (unmapped.get(k) ?? 0) + 1);

function utilReplacement(full, variants, prop, color, opacity) {
  const category = categoryOf(prop);
  let key = color.startsWith("[") ? color.slice(1, -1) : color;
  if (prop === "shadow" && !color.startsWith("[") && !/-\d+$/.test(color) && color !== "white" && color !== "black") return null;
  const op = opacity ? Number(String(opacity).replace(/[\[\]]/g, "")) : 100;
  let token;
  // Translucent white over dark panels (bg-white/10, border-white/20) is a highlight, not a surface.
  if (key === "white" && category === "bg" && opacity && op <= 30) token = "fg-on-emphasis";
  else if (key === "white" && category === "border" && opacity && op < 100) token = "line-on-emphasis";
  else token = resolveToken(reg, category, key);
  if (token === "line-on-emphasis" && !("line-on-emphasis" in reg)) reg["line-on-emphasis"] = "#fff";
  if (!token) return null;
  return `${variants}${prop}-${token}${opacity ? "/" + opacity : ""}`;
}

const STYLE_KEYS = /^(color|background|backgroundColor|borderColor|borderTopColor|borderBottomColor|borderLeftColor|borderRightColor|outlineColor|fill|stroke|stopColor|caretColor|accentColor)$/;
const styleCategory = (k) => (/^(color|fill|stroke|caretColor)$/.test(k) ? "text" : /^border|^outline/.test(k) ? "border" : "bg");

/** Rewrites literal hex inside JSX style={{ ... }} objects. */
function rewriteStyles(src) {
  let out = "", i = 0;
  for (;;) {
    const at = src.indexOf("style={{", i);
    if (at < 0) { out += src.slice(i); break; }
    let depth = 0, j = at + 6;
    for (; j < src.length; j++) {
      if (src[j] === "{") depth++;
      else if (src[j] === "}") { depth--; if (depth === 0) break; }
    }
    const block = src.slice(at, j + 1);
    const nb = block.replace(/(\b[A-Za-z]+)(\s*:\s*)(["'`])(#[0-9a-fA-F]{3}(?:[0-9a-fA-F]{3})?)\3/g, (m, key, sep, q, hex) => {
      if (!STYLE_KEYS.test(key)) return m;
      const token = resolveToken(reg, styleCategory(key), hex);
      if (!token) { note(`style ${key}:${hex}`); skipped++; return m; }
      converted++;
      return `${key}${sep}${q}var(--${token})${q}`;
    });
    out += src.slice(i, at) + nb;
    i = j + 1;
  }
  return out;
}

const changes = [];
for (const f of files) {
  const src = fs.readFileSync(f, "utf8");
  let n = 0;
  let next = src.replace(UTIL_RE, (full, variants, prop, color, opacity) => {
    const r = utilReplacement(full, variants, prop, color, opacity);
    if (!r) { note(`${prop}-${color}`); skipped++; return full; }
    n++; converted++;
    return r;
  });
  next = rewriteStyles(next);
  if (next !== src) {
    changedFiles++;
    changes.push([f, n]);
    if (args.write) fs.writeFileSync(f, next);
  }
}
if (args.write || args.registry) saveRegistry(reg);

console.log(`${args.write ? "WROTE" : "DRY RUN"}: ${files.length} files scanned, ${changedFiles} changed, ${converted} occurrences tokenized, ${skipped} left (unmappable).`);
if (args.verbose) for (const [f, n] of changes) console.log(`  ${f}: ${n}`);
const um = [...unmapped].sort((a, b) => b[1] - a[1]);
if (um.length) console.log("Unmapped (top 40):", um.slice(0, 40).map(([k, n]) => `${k}×${n}`).join(", "));
