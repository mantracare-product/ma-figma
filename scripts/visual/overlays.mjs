// Screenshots of the main drawers/overlays. Usage: node scripts/visual/overlays.mjs <outDir> <baseUrl> [light|dark]
// Env: PRESET=<id>, ONLY=a,b
import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { dismissPopups } from "./helpers.mjs";

const click = (loc) => loc.filter({ visible: true }).first().click({ timeout: 5000 });
export const OVERLAYS = [
  ["contact-drawer", "/clients/CL-005", async () => {}],
  ["invoice-drawer", "/invoices", (p) => click(p.getByRole("button", { name: /create invoice/i }))],
  ["claim-new", "/claims", (p) => click(p.getByRole("button", { name: /new claim/i }))],
  ["claim-detail", "/claims", (p) => click(p.getByText("CLM-2026-0042"))],
  ["modal-import", "/clients", (p) => click(p.locator("button:has(svg.lucide-upload)"))],
  ["dropdown", "/clients", (p) => click(p.getByRole("button", { name: /^leads$/i }))],
  ["palette", "/clients", (p) => p.keyboard.press("Control+k")],
];

const [outDir, base, mode = "light"] = process.argv.slice(2);
if (!outDir || !base) throw new Error("outDir and baseUrl required");
const only = process.env.ONLY?.split(",");
fs.mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ args: ["--font-render-hinting=none", "--disable-lcd-text", "--disable-font-subpixel-positioning", "--disable-gpu", "--disable-skia-runtime-opts"] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce", colorScheme: mode });
await ctx.clock.install({ time: new Date("2026-03-04T10:00:00Z") });
await ctx.addInitScript((c) => { try { localStorage.setItem("howItWorks_dontShowAgain", "true"); localStorage.setItem("mantraassist-theme-config", c); } catch {} }, JSON.stringify({ version: 2, mode, preset: process.env.PRESET || "classic" }));
for (const [name, route, open] of OVERLAYS) {
  if (only && !only.includes(name)) continue;
  const page = await ctx.newPage();
  try {
    await page.goto(base + route, { waitUntil: "load", timeout: 30000 });
    await page.waitForTimeout(1500);
    // Deep-linked drawers have their own close button, so do not dismiss popups there.
    if (name !== "contact-drawer") await dismissPopups(page);
    await open(page);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(outDir, `${name}.png`) });
  } catch (e) {
    console.log(`${name}: ${String(e.message).split("\n")[0].slice(0, 100)}`);
  }
  await page.close();
}
await browser.close();
