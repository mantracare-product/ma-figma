// Contrast audit: node scripts/visual/axe.mjs <light|dark> [WxH] [baseUrl]
import { chromium } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { dismissPopups } from "./helpers.mjs";
const ROUTES = [["overview","/"],["clients","/clients"],["call-logs","/call-logs"],["tasks","/tasks"],["appointments","/appointments"],["chats","/chats"],["claims","/claims"],["reports","/reports"],["settings","/settings/appearance"],["settings-team","/settings/team"],["profile","/profile"]];
const [theme = "light", vp = "1440x900", base = "http://localhost:5199"] = process.argv.slice(2);
const [w, h] = vp.split("x").map(Number);
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: w, height: h }, colorScheme: theme, reducedMotion: "reduce" });
await ctx.addInitScript((t) => { localStorage.setItem("howItWorks_dontShowAgain", "true"); localStorage.setItem("mantraassist-theme", t); }, theme);
let total = 0;
for (const [name, route] of ROUTES) {
  const p = await ctx.newPage();
  await p.goto(base + route); await dismissPopups(p); await p.waitForTimeout(1500);
  const r = await new AxeBuilder({ page: p }).withRules(["color-contrast"]).analyze();
  const nodes = r.violations.flatMap((v) => v.nodes);
  total += nodes.length;
  console.log(`${theme} ${name}: ${nodes.length} contrast nodes`);
  await p.close();
}
console.log(`TOTAL ${theme}: ${total}`);
await b.close();
