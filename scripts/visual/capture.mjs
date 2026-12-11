// Visual capture + overflow audit. Usage:
//   node scripts/visual/capture.mjs <outDir> <viewport:WxH[,WxH...]> [theme=light|dark|system] [baseUrl]
// Output is written outside committed source (default .tmp/). No patient data is logged;
// the prototype runs on local mock data only.
import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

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
  ["profile", "/profile"],
  ["admin-users", "/admin/users"],
  ["login", "/login"],
  ["patient-status", "/patient/status"],
];

const [outDir, vpArg = "1440x900", theme = "light", baseUrl = "http://localhost:5199"] = process.argv.slice(2);
if (!outDir) throw new Error("outDir required");
const only = process.env.ONLY ? process.env.ONLY.split(",") : null;

const browser = await chromium.launch();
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
  await ctx.addInitScript((t) => {
    try { localStorage.setItem("howItWorks_dontShowAgain", "true"); if (t !== "system") localStorage.setItem("mantraassist-theme", t); } catch {}
  }, theme);
  for (const [name, route] of ROUTES) {
    if (only && !only.includes(name)) continue;
    const page = await ctx.newPage();
    const dir = path.join(outDir, vp);
    fs.mkdirSync(dir, { recursive: true });
    let status = "ok";
    try {
      await page.goto(baseUrl + route, { waitUntil: "load", timeout: 30000 });
      await page.waitForTimeout(1500);
      // Dismiss the first-run nurture popup (TaskNurturePopup) so it never covers the screen.
      const closeBtn = page.locator('button[aria-label="Close"]').first();
      if (await closeBtn.isVisible().catch(() => false)) {
        await closeBtn.click({ timeout: 2000 }).catch(() => {});
        await page.waitForTimeout(400);
      }
      const m = await page.evaluate(() => ({
        sw: document.documentElement.scrollWidth,
        cw: document.documentElement.clientWidth,
        bsw: document.body.scrollWidth,
      }));
      await page.screenshot({ path: path.join(dir, `${name}.png`), fullPage: false });
      report.push({ vp, name, route, overflow: m.sw > m.cw || m.bsw > m.cw, ...m });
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
