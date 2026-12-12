/**
 * Dark themes: finds grey/white outlines that read as hard boxes.
 *   node scripts/theme/audit-boundaries.mjs <baseUrl> [preset:mode,...]
 * Flags borders and box-shadow rings on non-controls whose colour, over the surface they sit on,
 * exceeds 1.6:1. Controls, selected indicators and coloured borders are not boundaries in this sense.
 */
import { chromium } from "@playwright/test";
import fs from "node:fs";
import { dismissPopups } from "../visual/helpers.mjs";
import { ROUTES } from "../visual/routes.mjs";
import { OVERLAYS } from "../visual/overlay-list.mjs";

const DARK = "classic,slate,mint,ember,crystal,midnight,noir,volt,orchid,indigo".split(",").map((p) => `${p}:dark`).join(",");
const [base = "http://localhost:5210", list = DARK] = process.argv.slice(2);
const only = process.env.ONLY?.split(",");
const browser = await chromium.launch();
const report = {};

const scan = () => {
  const cv = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const cache = new Map();
  const rgba = (c) => {
    if (!cache.has(c)) { cv.clearRect(0, 0, 1, 1); cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; cache.set(c, [d[0], d[1], d[2], d[3] / 255]); }
    return cache.get(c);
  };
  const over = (top, under) => [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3]));
  const lum = (c) => c.slice(0, 3).map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)).reduce((n, v, i) => n + v * [0.2126, 0.7152, 0.0722][i], 0);
  const ratio = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
  const backdrop = (el) => {
    const chain = [];
    for (let n = el; n; n = n.parentElement) chain.unshift(rgba(getComputedStyle(n).backgroundColor));
    return chain.reduce((under, c) => over(c, under), [0, 0, 0]);
  };
  const CONTROL = "button, input, select, textarea, a, label, [role=button], [role=tab], [role=radio], [role=switch], [role=checkbox], [role=combobox], [aria-selected=true], [data-state=active], img, iframe, .rounded-full, .border-input, .border-l-brand, :has(> input), :has(> select), :has(> textarea)";
  const found = new Set();
  for (const el of document.querySelectorAll("body *")) {
    if (el.matches(CONTROL) || el.closest("button, a, [role=radio]")) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 24 && r.height < 24) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || Number(cs.opacity) === 0) continue;
    const colours = [];
    for (const side of ["Top", "Bottom", "Left", "Right"]) if (parseFloat(cs[`border${side}Width`]) > 0 && cs[`border${side}Style`] !== "none") colours.push(cs[`border${side}Color`]);
    // Rings: box-shadow layers with no offset or blur and a spread.
    for (const layer of cs.boxShadow.split(/,(?![^(]*\))/)) {
      const m = layer.match(/^\s*(.*?\))\s+0px 0px 0px (\d+(?:\.\d+)?)px/);
      if (m && Number(m[2]) > 0) colours.push(m[1]);
    }
    if (!colours.length) continue;
    const bg = backdrop(el.parentElement ?? el);
    for (const value of colours) {
      const c = rgba(value);
      if (c[3] === 0 || Math.max(...c.slice(0, 3)) - Math.min(...c.slice(0, 3)) > 60) continue;
      const k = ratio(over(c, bg), bg);
      if (k > 1.6) { found.add(`${value} ${k.toFixed(1)} ${el.tagName.toLowerCase()} .${String(el.className.baseVal ?? el.className).split(/\s+/).filter((x) => /border|ring|divide|shadow/.test(x)).slice(0, 4).join(".")}`); break; }
    }
  }
  return [...found];
};

for (const item of list.split(",")) {
  const [preset, mode] = item.split(":");
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  await ctx.addInitScript((c) => { try { localStorage.setItem("howItWorks_dontShowAgain", "true"); localStorage.setItem("mantraassist-theme-config", c); } catch {} }, JSON.stringify({ version: 2, mode, preset }));
  for (const [name, route, open] of [...ROUTES.map(([n, r]) => [n, r, null]), ...OVERLAYS]) {
    if (/login|patient/.test(name) || (only && !only.includes(name))) continue;
    const page = await ctx.newPage();
    try {
      await page.goto(base + route, { waitUntil: "load", timeout: 30000 });
      await page.waitForTimeout(800);
      if (name !== "contact-drawer") await dismissPopups(page, { first: 1000 });
      if (open) { await open(page); await page.waitForTimeout(800); }
      for (const f of await page.evaluate(scan)) ((report[item] ??= {})[f] ??= []).push(name);
    } catch (e) {
      console.log(`${item} ${name}: ${String(e.message).split("\n")[0].slice(0, 90)}`);
    }
    await page.close();
  }
  await ctx.close();
  const rows = Object.entries(report[item] ?? {});
  console.log(`${item}: ${rows.length} boundary kinds`);
  if (process.env.VERBOSE) for (const [k, where] of rows.sort((a, b) => b[1].length - a[1].length).slice(0, 20)) console.log(`  ${k}  [${where.slice(0, 2)}]`);
}
await browser.close();
fs.writeFileSync(".tmp/boundaries.json", JSON.stringify(report, null, 1));
process.exit(Object.keys(report).length ? 1 : 0);
