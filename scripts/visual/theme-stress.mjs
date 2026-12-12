// Upload a bright, busy image through the real UI, then check the phone sheet and 200% zoom.
//   node scripts/visual/theme-stress.mjs <outDir> [baseUrl]
import { chromium } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import fs from "node:fs";
import path from "node:path";
import { dismissPopups } from "./helpers.mjs";

const [outDir, base = "http://localhost:5199"] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch();

async function open(ctx, route) {
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(base + route, { waitUntil: "load", timeout: 45000 });
  await page.waitForTimeout(1500);
  await dismissPopups(page, { first: 3500 });
  return { page, errors };
}
async function report(page, name, errors) {
  await page.screenshot({ path: path.join(outDir, `${name}.png`) });
  const r = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
  const nodes = r.violations.flatMap((v) => v.nodes);
  const info = await page.evaluate(() => ({ bg: document.documentElement.getAttribute("data-bg"), overflowX: document.documentElement.scrollWidth > window.innerWidth }));
  console.log(name, JSON.stringify({ ...info, contrast: nodes.length, errors: errors.slice(0, 2), first: nodes.slice(0, 3).map((n) => n.target.join(" ").slice(0, 80)) }));
}
const context = async (viewport, extra = {}) => {
  const ctx = await browser.newContext({ viewport, reducedMotion: "reduce", ...extra });
  await ctx.addInitScript(() => localStorage.setItem("howItWorks_dontShowAgain", "true"));
  return ctx;
};

for (const [preset, mode] of [["classic", "light"], ["slate", "dark"]]) {
  const ctx = await context({ width: 1440, height: 900 });
  await ctx.addInitScript((c) => { if (!localStorage.getItem("mantraassist-theme-config")) localStorage.setItem("mantraassist-theme-config", c); }, JSON.stringify({ version: 2, mode, preset }));
  const { page, errors } = await open(ctx, "/settings/appearance");
  const png = await page.evaluate(() => {
    const c = Object.assign(document.createElement("canvas"), { width: 2400, height: 1500 });
    const g = c.getContext("2d");
    for (let i = 0; i < 2400; i++) {
      g.fillStyle = ["#ffff00", "#ff00cc", "#00ffee", "#ffffff", "#000000"][i % 5];
      g.fillRect((i * 137) % 2400, (i * 89) % 1500, 130, 130);
    }
    return c.toDataURL("image/png").split(",")[1];
  });
  await page.getByRole("tab", { name: "Image" }).click();
  await page.locator('input[type=file][accept*="image"]').setInputFiles({ name: "busy.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") });
  await page.waitForFunction(() => document.documentElement.getAttribute("data-bg") === "image", null, { timeout: 20000 });
  await page.getByText(/Glass effect/).click();
  await page.waitForTimeout(800);
  await report(page, `${preset}-${mode}-image-appearance`, errors);
  await page.goto(base + "/clients");
  await page.waitForTimeout(2500);
  await dismissPopups(page, { first: 3000 });
  await report(page, `${preset}-${mode}-image-clients`, errors);
  await ctx.close();
}

const phone = await context({ width: 390, height: 844 }, { hasTouch: true, isMobile: true });
const p = await open(phone, "/clients");
await p.page.evaluate(() => window.dispatchEvent(new CustomEvent("mantraassist:open-appearance")));
await p.page.waitForTimeout(1200);
const small = await p.page.evaluate(() => [...document.querySelectorAll('[role=dialog] button, [role=dialog] [role=radio], [role=dialog] input[type=text], [role=dialog] input[type=color]')]
  .map((e) => ({ h: Math.round(e.getBoundingClientRect().height), t: (e.textContent || e.getAttribute("aria-label") || "").trim().slice(0, 24) }))
  .filter((e) => e.h > 0 && e.h < 44));
console.log("touch targets under 44px:", JSON.stringify(small));
await report(p.page, "phone-sheet", p.errors);
await phone.close();

// 200% zoom of a 1440x900 window is a 720x450 CSS viewport.
const zoom = await context({ width: 720, height: 450 }, { deviceScaleFactor: 2 });
const z = await open(zoom, "/settings/appearance");
await report(z.page, "zoom200-appearance", z.errors);
await browser.close();
