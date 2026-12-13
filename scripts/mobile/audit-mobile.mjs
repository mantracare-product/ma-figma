/**
 * Phone/tablet audit. Usage:
 *   node scripts/mobile/audit-mobile.mjs [baseUrl]
 * Env: DEVICES=iphone-15,se  THEMES=classic:light,volt:dark  ONLY=clients,claims  AXE=0  SHOTS=<dir>
 * Needs a running build. Checks every route for horizontal overflow, text under 12px, small touch
 * targets, a primary action that hides content, and axe violations; then checks the shell sheets.
 * Writes .tmp/mobile/audit.json and exits 1 when anything is found.
 */
import { chromium } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import fs from "node:fs";
import path from "node:path";
import { dismissPopups } from "../visual/helpers.mjs";
import { ROUTES } from "../visual/routes.mjs";
import { OVERLAYS } from "../visual/overlay-list.mjs";

const base = process.argv[2] || "http://localhost:5200";
const DEVICES = {
  "iphone-se": [375, 667], "iphone-15": [390, 844], "large": [430, 932], "pixel-7": [412, 915],
  "android-small": [360, 640], "landscape": [844, 390], "ipad-mini": [768, 1024],
};
const devices = (process.env.DEVICES || Object.keys(DEVICES).join(",")).split(",");
const themes = (process.env.THEMES || "classic:light,volt:dark,crystal:dark,cobalt:light,midnight:dark").split(",");
const only = process.env.ONLY?.split(",");
const EXTRA = [["client-detail", "/clients/CL-005"], ["call-detail", "/call-logs/1"], ["settings-org", "/settings/organization"], ["settings-integrations", "/settings/integrations"], ["settings-sections", "/settings/sections-fields"], ["scribe", "/scribe"], ["signup", "/signup"]];
// The command palette is a keyboard shortcut; phones use the search sheet checked below.
const routes = [...ROUTES, ...EXTRA, ...OVERLAYS.filter(([n]) => n !== "palette").map(([n, url, open]) => [`overlay-${n}`, url, open])]
  .filter(([n]) => !only || only.includes(n));

const browser = await chromium.launch();
const results = [];

async function newContext(device, theme) {
  const [w, h] = DEVICES[device];
  const [preset, mode] = theme.split(":");
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, reducedMotion: "reduce", colorScheme: mode });
  await ctx.addInitScript((c) => {
    try {
      localStorage.setItem("howItWorks_dontShowAgain", "true");
      localStorage.setItem("mantraassist-theme-config", c);
    } catch {}
  }, JSON.stringify({ version: 3, mode, preset }));
  return ctx;
}

const probe = () => {
  const vw = document.documentElement.clientWidth;
  const name = (el) => {
    const cls = typeof el.className === "string" ? el.className.split(" ").filter(Boolean).slice(0, 3).join(".") : "";
    const label = el.getAttribute("aria-label") || el.textContent?.trim().slice(0, 24) || "";
    return `${el.tagName.toLowerCase()}.${cls} "${label}"`;
  };
  const shown = (el) => {
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return cs.visibility !== "hidden" && cs.display !== "none" && r.width > 1 && r.height > 1 && !el.closest("[inert], [aria-hidden=true], .sr-only");
  };
  const inScroller = (el) => {
    for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) {
      const o = getComputedStyle(n).overflowX;
      if ((o === "auto" || o === "scroll") && !n.matches("main")) return true;
    }
    return false;
  };
  const overflow = [], smallText = new Set(), smallTargets = [];
  for (const el of document.querySelectorAll("body *")) {
    if (!shown(el) || el.closest("#mantra-chat-widget")) continue;
    const r = el.getBoundingClientRect();
    if (r.right > vw + 1 && r.left < vw && !inScroller(el)) overflow.push(`${name(el)} right=${Math.round(r.right)}`);
    const ownText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (ownText && parseFloat(getComputedStyle(el).fontSize) < 12) smallText.add(name(el));
    // Buttons and tabs get a 44px hit area from mobile CSS (pseudo-element), so only the rest are measured.
    if (el.matches("a[href], select, input:not([type=hidden]):not([type=checkbox]):not([type=radio])")) {
      const box = el.closest("label, .m-field, button") || el.parentElement;
      const height = Math.max(r.height, box?.getBoundingClientRect().height || 0);
      if (height < 40 && !el.closest("p")) smallTargets.push(`${name(el)} h=${Math.round(height)}`);
    }
  }
  const main = document.querySelector("main.app-canvas");
  const sideScroll = document.documentElement.scrollWidth > vw || (main ? main.scrollWidth > main.clientWidth + 1 : false);
  // Scrolled to the end, the floating action must not sit over the last content.
  let covered = null;
  const fab = document.querySelector("[data-mobile-fab]");
  const drawerOpen = document.querySelector("[data-drawer-panel], [role=dialog]");
  if (!drawerOpen && main && fab && shown(fab) && getComputedStyle(fab).position === "fixed") {
    main.scrollTop = main.scrollHeight;
    const f = fab.getBoundingClientRect();
    const hit = [...main.querySelectorAll("button, a, input, td, li")].find((el) => {
      if (el === fab || !shown(el)) return false;
      const b = el.getBoundingClientRect();
      return b.height < 200 && b.bottom > f.top + 4 && b.top < f.bottom - 4 && b.right > f.left + 4 && b.left < f.right - 4;
    });
    covered = hit ? name(hit) : null;
    main.scrollTop = 0;
  }
  return { sideScroll, overflow: overflow.slice(0, 8), smallText: [...smallText].slice(0, 8), smallTargets: smallTargets.slice(0, 8), covered };
};

for (const theme of themes) {
  for (const device of devices) {
    const ctx = await newContext(device, theme);
    for (const [route, url, open] of routes) {
      const page = await ctx.newPage();
      const row = { theme, device, route };
      try {
        await page.goto(base + url, { waitUntil: "load", timeout: 30000 });
        await page.waitForTimeout(1200);
        if (route !== "overlay-contact-drawer") await dismissPopups(page, { first: 1200 });
        if (open) {
          await open(page);
          await page.waitForTimeout(1000);
        }
        Object.assign(row, await page.evaluate(probe));
        if (process.env.SHOTS) {
          fs.mkdirSync(path.join(process.env.SHOTS, `${device}-${theme.replace(":", "-")}`), { recursive: true });
          await page.screenshot({ path: path.join(process.env.SHOTS, `${device}-${theme.replace(":", "-")}`, `${route}.png`) });
        }
        // axe once per theme on the primary phone; layout-independent rules need no repeat per device.
        if (process.env.AXE !== "0" && device === devices[0]) {
          const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze();
          row.axe = axe.violations.map((v) => ({ id: v.id, impact: v.impact, count: v.nodes.length, sample: v.nodes[0]?.target.join(" ") }));
        }
      } catch (e) {
        row.error = String(e.message).split("\n")[0].slice(0, 120);
      }
      results.push(row);
      await page.close();
    }
    await ctx.close();
  }
}

// Shell behaviour: each sheet opens, closes on browser back and on ESC; offline banner; deep link back.
const shell = [];
const check = (name, ok) => shell.push({ name, ok: Boolean(ok) });
{
  const ctx = await newContext(devices[0], themes[0]);
  const page = await ctx.newPage();
  try {
    await page.goto(base + "/clients", { waitUntil: "load" });
    await page.waitForTimeout(1200);
    await dismissPopups(page);
    const dialog = (title) => page.getByRole("dialog", { name: title });
    for (const [button, title] of [["More", "More"], ["Search", "Search"], ["Account and organization", /.+/]]) {
      const open = () => page.getByRole("button", { name: button, exact: true }).click();
      await open();
      check(`${button} sheet opens`, await dialog(title).waitFor({ timeout: 5000 }).then(() => true, () => false));
      await page.goBack();
      await page.waitForTimeout(300);
      check(`${button} sheet closes on back`, (await page.getByRole("dialog").count()) === 0 && page.url().endsWith("/clients"));
      await open();
      await page.waitForTimeout(300);
      await page.keyboard.press("Escape");
      await page.waitForTimeout(300);
      check(`${button} sheet closes on ESC`, (await page.getByRole("dialog").count()) === 0);
    }
    await page.getByRole("button", { name: "More", exact: true }).click();
    await dialog("More").getByRole("button", { name: "Reports" }).click();
    await page.waitForTimeout(800);
    check("More navigates", page.url().endsWith("/reports"));
    await page.goBack();
    await page.waitForTimeout(500);
    check("back from More destination skips the sheet", page.url().endsWith("/clients") && (await page.getByRole("dialog").count()) === 0);
    await ctx.setOffline(true);
    await page.waitForTimeout(300);
    check("offline banner shows", await page.getByRole("status").filter({ hasText: "offline" }).isVisible());
    await ctx.setOffline(false);
    await page.goto(base + "/call-logs/1", { waitUntil: "load" });
    await page.waitForTimeout(1200);
    await dismissPopups(page, { first: 800 });
    await page.getByRole("button", { name: "Back", exact: true }).first().click();
    await page.waitForTimeout(500);
    check("deep link back goes to parent", page.url().endsWith("/call-logs"));
  } catch (e) {
    check(`shell script: ${String(e.message).split("\n")[0]}`, false);
  }
  await ctx.close();
}
await browser.close();

fs.mkdirSync(".tmp/mobile", { recursive: true });
fs.writeFileSync(".tmp/mobile/audit.json", JSON.stringify({ results, shell }, null, 2));
const kinds = ["error", "sideScroll", "overflow", "smallText", "smallTargets", "covered", "axe"];
const bad = (r, k) => (Array.isArray(r[k]) ? r[k].length > 0 : Boolean(r[k]));
console.log(`screens checked: ${results.length}`);
for (const k of kinds) {
  const hit = results.filter((r) => bad(r, k));
  console.log(`${k}: ${hit.length} screens [${[...new Set(hit.map((r) => r.route))].join(", ")}]`);
}
console.log(`shell: ${shell.filter((s) => s.ok).length}/${shell.length} passed`);
shell.filter((s) => !s.ok).forEach((s) => console.log(`  FAIL ${s.name}`));
process.exit(results.some((r) => kinds.some((k) => bad(r, k))) || shell.some((s) => !s.ok) ? 1 : 0);
