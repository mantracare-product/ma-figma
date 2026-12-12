// Screenshots + axe color-contrast for every preset x mode.
//   node scripts/visual/theme-matrix.mjs <outDir> [baseUrl]
// Env: COMBOS=slate:dark,mint:light  VIEWPORTS=1440x900,390x844  CONFIG=<extra config json>  ONLY=routes
import { chromium } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import fs from "node:fs";
import path from "node:path";
import { dismissPopups } from "./helpers.mjs";

const [outDir, base = "http://localhost:5199"] = process.argv.slice(2);
const ROUTES = [["overview", "/"], ["clients", "/clients"], ["call-logs", "/call-logs"], ["process", "/process"], ["deals", "/deals"], ["tasks", "/tasks"], ["appointments", "/appointments"], ["chats", "/chats"], ["reports", "/reports"], ["invoices", "/invoices"], ["settings", "/settings"], ["appearance", "/settings/appearance"]];
const COMBOS = (process.env.COMBOS ?? "classic:light,classic:dark,slate:light,slate:dark,mint:light,mint:dark,ember:light,ember:dark,midnight:dark").split(",");
const VIEWPORTS = (process.env.VIEWPORTS ?? "1440x900,390x844").split(",");
const only = process.env.ONLY?.split(",");

const browser = await chromium.launch();
const results = [];
for (const combo of COMBOS) {
  const [preset, mode] = combo.split(":");
  for (const vp of VIEWPORTS) {
    const [width, height] = vp.split("x").map(Number);
    const phone = width < 1024;
    const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: phone, isMobile: phone, reducedMotion: "reduce", colorScheme: mode });
    const cfg = { version: 2, mode, preset, ...JSON.parse(process.env.CONFIG || "{}") };
    await ctx.addInitScript((c) => { localStorage.setItem("howItWorks_dontShowAgain", "true"); localStorage.setItem("mantraassist-theme-config", c); }, JSON.stringify(cfg));
    const dir = path.join(outDir, `${preset}-${mode}`, vp);
    fs.mkdirSync(dir, { recursive: true });
    const shoot = async (page, name) => {
      await page.screenshot({ path: path.join(dir, `${name}.png`) });
      const r = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
      const nodes = r.violations.flatMap((v) => v.nodes).map((n) => {
        const d = n.any[0]?.data ?? {};
        return { target: n.target.join(" ").slice(0, 100), fg: d.fgColor, bg: d.bgColor, ratio: d.contrastRatio, text: n.html.replace(/<[^>]+>/g, "").slice(0, 30) };
      });
      results.push({ combo, vp, name, count: nodes.length, nodes });
    };
    const list = [...ROUTES, ["drawer-appearance", "/clients"], ["drawer-add-lead", "/clients"], ["kanban", "/deals"], ["dropdown", "/clients"], ["palette", "/clients"], ["modal", "/clients"], ["toast", "/clients"]];
    // Overlays are best effort: a screen without the control records an error instead of a shot.
    const icon = (page, name) => page.locator(`button:has(svg.lucide-${name})`).filter({ visible: true }).first().click({ timeout: 4000 });
    const actions = {
      kanban: (page) => page.locator("button:has(svg.lucide-kanban), button:has(svg.lucide-square-kanban), button:has(svg.lucide-layout-grid), button:has(svg.lucide-columns-3)").filter({ visible: true }).first().click({ timeout: 4000 }),
      dropdown: (page) => page.getByRole("button", { name: /^leads$/i }).first().click({ timeout: 4000 }),
      palette: (page) => page.keyboard.press("Control+k"),
      modal: (page) => icon(page, "upload"),
      toast: (page) => icon(page, "download"),
    };
    for (const [name, route] of list) {
      if (only && !only.includes(name)) continue;
      const page = await ctx.newPage();
      try {
        await page.goto(base + route, { waitUntil: "load", timeout: 45000 });
        await page.waitForTimeout(1500);
        await dismissPopups(page, { first: 3500 });
        if (name === "drawer-appearance") await page.evaluate(() => window.dispatchEvent(new CustomEvent("mantraassist:open-appearance")));
        if (name === "drawer-add-lead") await page.getByRole("button", { name: /add lead/i }).first().click({ timeout: 4000 });
        if (actions[name]) await actions[name](page);
        if (name.startsWith("drawer") || actions[name]) await page.waitForTimeout(name === "toast" ? 500 : 1200);
        await shoot(page, name);
      } catch (e) {
        results.push({ combo, vp, name, error: String(e.message).slice(0, 120) });
      }
      await page.close();
    }
    await ctx.close();
  }
  console.log(combo, "violating nodes:", results.filter((r) => r.combo === combo).reduce((a, r) => a + (r.count ?? 0), 0));
}
await browser.close();
fs.writeFileSync(path.join(outDir, "axe.json"), JSON.stringify(results, null, 1));
const errors = results.filter((r) => r.error);
console.log("screens", results.length, "errors", errors.length);
for (const e of errors.slice(0, 8)) console.log(e.combo, e.vp, e.name, e.error);
