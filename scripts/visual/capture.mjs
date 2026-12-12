// Visual capture + overflow audit. Usage:
//   node scripts/visual/capture.mjs <outDir> <viewport:WxH[,WxH...]> [theme=light|dark|system] [baseUrl]
// Output is written outside committed source (default .tmp/). No patient data is logged;
// the prototype runs on local mock data only.
import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { dismissPopups } from "./helpers.mjs";

export const ROUTES = [
  ["overview", "/"],
  ["clients", "/clients"],
  ["call-logs", "/call-logs"],
  ["deals", "/deals"],
  ["process", "/process"],
  ["tasks", "/tasks"],
  ["appointments", "/appointments"],
  ["chats", "/chats"],
  ["claims", "/claims"],
  ["invoices", "/invoices"],
  ["payments", "/payments"],
  ["reports", "/reports"],
  ["services", "/services"],
  ["users", "/users"],
  ["web-forms", "/web-forms"],
  ["automation", "/automation"],
  ["knowledge-base", "/knowledge-base"],
  ["settings", "/settings"],
  ["settings-team", "/settings/team"],
  ["settings-billing", "/settings/billing"],
  ["settings-appearance", "/settings/appearance"],
  ["profile", "/profile"],
  ["admin-users", "/admin/users"],
  ["login", "/login"],
  ["patient-status", "/patient/status"],
];

const [outDir, vpArg = "1440x900", theme = "light", baseUrl = "http://localhost:5199"] = process.argv.slice(2);
if (!outDir) throw new Error("outDir required");
const only = process.env.ONLY ? process.env.ONLY.split(",") : null;

// Deterministic text rasterisation for pixel diffs (glyph AA otherwise varies run to run).
const browser = await chromium.launch({ args: ["--font-render-hinting=none", "--disable-lcd-text", "--disable-font-subpixel-positioning", "--disable-gpu", "--disable-skia-runtime-opts"] });
const report = [];
for (const vp of vpArg.split(",")) {
  const [w, h] = vp.split("x").map(Number);
  const mobile = w < 1024;
  const ctx = await browser.newContext({
    viewport: { width: w, height: h },
    deviceScaleFactor: 1,
    hasTouch: mobile,
    isMobile: mobile,
    reducedMotion: "reduce",
    colorScheme: theme === "dark" ? "dark" : "light",
  });
  if (process.env.FREEZE) await ctx.clock.install({ time: new Date("2026-03-04T10:00:00Z") });
  await ctx.addInitScript((t) => {
    try { localStorage.setItem("howItWorks_dontShowAgain", "true"); if (t !== "system") localStorage.setItem("mantraassist-theme", t); } catch {}
  }, theme);
  // Optional: PRESET=<id> and/or CONFIG=<json> seed the v2 theme config.
  if (process.env.PRESET || process.env.CONFIG) {
    const cfg = { version: 2, mode: theme, preset: process.env.PRESET || "classic", ...JSON.parse(process.env.CONFIG || "{}") };
    await ctx.addInitScript((c) => { try { localStorage.setItem("mantraassist-theme-config", c); } catch {} }, JSON.stringify(cfg));
  }
  for (const [name, route] of ROUTES) {
    if (only && !only.includes(name)) continue;
    const page = await ctx.newPage();
    const dir = path.join(outDir, vp);
    fs.mkdirSync(dir, { recursive: true });
    let status = "ok";
    try {
      await page.goto(baseUrl + route, { waitUntil: "load", timeout: 30000 });
      await page.waitForTimeout(1500);
      await dismissPopups(page);
      const m = await page.evaluate(() => {
        const vw = document.documentElement.clientWidth;
        const scrollsX = (el) => {
          for (let n = el.parentElement; n; n = n.parentElement) {
            const o = getComputedStyle(n).overflowX;
            if ((o === "auto" || o === "scroll") && n.scrollWidth > n.clientWidth) return true;
            if (n === document.body) break;
          }
          return false;
        };
        const clipped = [];
        for (const el of document.querySelectorAll("body *")) {
          const cs = getComputedStyle(el);
          if (cs.position === "fixed" || cs.visibility === "hidden" || cs.display === "none") continue;
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) continue;
          if (r.right > vw + 1 && !scrollsX(el)) {
            // skip anything inside an off-canvas / transformed-away panel
            if (el.closest("[inert]")) continue;
            clipped.push((el.tagName.toLowerCase() + (el.className && typeof el.className === "string" ? "." + el.className.split(" ").slice(0, 2).join(".") : "")).slice(0, 70) + " r=" + Math.round(r.right));
          }
        }
        return { sw: document.documentElement.scrollWidth, cw: vw, bsw: document.body.scrollWidth, clippedCount: clipped.length, clippedSample: clipped.slice(0, 3) };
      });
      await page.screenshot({ path: path.join(dir, `${name}.png`), fullPage: false });
      report.push({ vp, name, route, overflow: m.sw > m.cw || m.bsw > m.cw || m.clippedCount > 0, ...m });
    } catch (e) {
      status = "error:" + String(e.message).slice(0, 80);
      report.push({ vp, name, route, status });
    }
    await page.close();
  }
  await ctx.close();
}
await browser.close();
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, `report-${theme}.json`), JSON.stringify(report, null, 2));
const bad = report.filter((r) => r.overflow || r.status);
console.log(`captured ${report.length}; overflow/errors: ${bad.length}`);
for (const b of bad) console.log(JSON.stringify(b));
