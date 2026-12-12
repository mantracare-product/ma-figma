/**
 * Finds colours on screen that the active preset does not define.
 *   node scripts/theme/audit-offtheme.mjs <baseUrl> [preset:mode,...]
 * Needs a running build. Reports by element class; exit code 1 when anything is found.
 *
 * Allowed: any resolved value of the preset's variables at any opacity, white, black, grey-free
 * transparency, and mixes of two allowed colours (color-mix, gradients and hover tints).
 */
import { chromium } from "@playwright/test";
import fs from "node:fs";
import { dismissPopups } from "../visual/helpers.mjs";
import { ROUTES } from "../visual/routes.mjs";
import { OVERLAYS } from "../visual/overlay-list.mjs";
import { EXCLUDED_HEX } from "./token-map.mjs";

const [base = "http://localhost:5210", list = "volt:light,indigo:light,ember:light,orchid:dark,noir:dark"] = process.argv.slice(2);
// Documented exception: stage colours are user data that identify a stage, not decoration.
const DATA = [...new Set(["src/lib/claimWorkflows.ts", "src/lib/useProcessStore.ts", "src/app/components/common/ChevronStageRibbon.tsx"]
  .flatMap((f) => fs.readFileSync(f, "utf8").match(/#[0-9a-fA-F]{6}\b/g) ?? []))]
  .map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
// Third-party brand colours (WhatsApp, Google, ...) never follow the theme.
DATA.push(...[...EXCLUDED_HEX].map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))));
const browser = await chromium.launch();
const report = {};

async function scan(page) {
  return page.evaluate((data) => {
    const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    const rgba = (c) => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1); return [...ctx.getImageData(0, 0, 1, 1).data]; };
    const allowed = [[255, 255, 255], [0, 0, 0], ...data];
    for (const root of [document.documentElement, ...document.querySelectorAll(".app-sidebar, .app-header")]) {
      const cs = getComputedStyle(root);
      for (const name of cs) if (name.startsWith("--")) {
        const v = cs.getPropertyValue(name).trim();
        if (/^(#|rgb|hsl|oklch|oklab|color\()/.test(v)) allowed.push(rgba(v).slice(0, 3));
      }
    }
    const near = (c) => allowed.some((a) => Math.abs(a[0] - c[0]) <= 6 && Math.abs(a[1] - c[1]) <= 6 && Math.abs(a[2] - c[2]) <= 6);
    // Chromatic colours only: greys and near-greys are indistinguishable from neutral tokens by eye.
    const chromatic = (c) => Math.max(c[0], c[1], c[2]) - Math.min(c[0], c[1], c[2]) > 40;
    const found = [];
    const seen = new Set();
    for (const el of document.querySelectorAll("body *")) {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height || el.closest("img, iframe, video, [data-allow-offtheme]")) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === "hidden") continue;
      // Stage chevrons are filled from a tint mixed from the theme at the element, not listed on the root.
      if (/var\(--stage-/.test(el.getAttribute("style") || "")) continue;
      const checks = [["color", el.childNodes.length && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) ? cs.color : null], ["background", cs.backgroundColor], ["border", parseFloat(cs.borderTopWidth) ? cs.borderTopColor : null]];
      for (const [prop, value] of checks) {
        if (!value) continue;
        const c = rgba(value);
        if (c[3] < 40 || !chromatic(c) || near(c)) continue;
        const cls = (typeof el.className === "string" ? el.className : "").split(/\s+/).filter((k) => /(bg|text|border)-/.test(k)).slice(0, 3).join(" ");
        const key = `${prop} rgb(${c.slice(0, 3)}) ${el.tagName.toLowerCase()} ${cls}`;
        if (!seen.has(key)) { seen.add(key); found.push(key); }
      }
    }
    // No theme but Classic draws a line under the header or beside the logo.
    if (document.documentElement.dataset.preset !== "classic") {
      for (const el of document.querySelectorAll(".app-header, .app-chrome-logo")) {
        const cs = getComputedStyle(el);
        const lines = ["Bottom", "Right"].some((side) => parseFloat(cs[`border${side}Width`]) > 0 && rgba(cs[`border${side}Color`])[3] > 0);
        const inset = /inset/.test(cs.boxShadow) && /0px -?[1-9]px 0px 0px/.test(cs.boxShadow);
        if (lines || inset || cs.borderImageSource !== "none") found.push(`header-line ${el.className.split(" ")[0]}`);
      }
    }
    return found;
  }, DATA);
}

for (const item of list.split(",")) {
  const [preset, mode] = item.split(":");
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  await ctx.addInitScript((c) => { try { localStorage.setItem("howItWorks_dontShowAgain", "true"); localStorage.setItem("mantraassist-theme-config", c); } catch {} }, JSON.stringify({ version: 2, mode, preset }));
  const targets = [...ROUTES.map(([n, route]) => [n, route, null]), ...OVERLAYS];
  for (const [name, route, open] of targets) {
    if (/login|patient/.test(name)) continue;
    const page = await ctx.newPage();
    try {
      await page.goto(base + route, { waitUntil: "load", timeout: 30000 });
      await page.waitForTimeout(900);
      if (name !== "contact-drawer") await dismissPopups(page, { first: 1200 });
      if (open) { await open(page); await page.waitForTimeout(900); }
      for (const f of await scan(page)) ((report[item] ??= {})[f] ??= []).push(name);
    } catch (e) {
      console.log(`${item} ${name}: ${String(e.message).split("\n")[0].slice(0, 90)}`);
    }
    await page.close();
  }
  await ctx.close();
  const rows = Object.entries(report[item] ?? {});
  console.log(`\n${item}: ${rows.length} off-theme colour/element kinds`);
  for (const [k, where] of rows.sort((a, b) => b[1].length - a[1].length).slice(0, 14)) console.log(`  ${k}  [${where.slice(0, 3).join(", ")}]`);
}
await browser.close();
fs.writeFileSync(".tmp/offtheme.json", JSON.stringify(report, null, 1));
process.exit(Object.keys(report).length ? 1 : 0);
