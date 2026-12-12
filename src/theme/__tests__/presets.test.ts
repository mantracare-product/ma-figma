import { describe, it, expect } from "vitest";
import fs from "node:fs";
import { PRESETS, presetModes, getPreset } from "../presets";
import { buildTokens, sidebarTokens, allTokenNames } from "../tokens";
import { parseConfig } from "../config";
import { buildBootCache } from "../boot";
import { buildOverrides } from "../customize";
import { effectiveScrim, backgroundCss } from "../background";
import { contrastHex } from "../color";
import { checkTokens, checkGlass, over } from "../../../scripts/theme/contrast-lib.mjs";

const IDS = ["classic", "slate", "crystal", "mint", "ember", "midnight", "noir", "volt", "orchid", "indigo"];
const image = { type: "image" as const, blur: 0, dim: 0, glass: true };
const every = PRESETS.flatMap((p) => presetModes(p).map((mode) => [p.id, mode] as const));

describe("preset registry", () => {
  it("registers all ten, Classic first", () => {
    expect(PRESETS.map((p) => p.id)).toEqual(IDS);
  });
  it("declares the intended modes", () => {
    expect(presetModes(getPreset("noir"))).toEqual(["dark"]);
    for (const id of ["crystal", "volt", "orchid", "indigo"]) expect(presetModes(getPreset(id))).toEqual(["light", "dark"]);
  });
  it.each(every)("%s %s has the complete token set", (id, mode) => {
    const t = buildTokens(getPreset(id), mode);
    expect(allTokenNames().filter((n) => t[n] === undefined)).toEqual([]);
  });
  it.each(every.filter(([id]) => id !== "classic"))("%s %s passes contrast, including glass and its sidebar", (id, mode) => {
    const t = buildTokens(getPreset(id), mode);
    expect(checkTokens(t).failures).toEqual([]);
    expect(checkGlass(t, { imageScrim: effectiveScrim(image, t) }).failures).toEqual([]);
    const panel = sidebarTokens(getPreset(id), mode);
    if (panel) expect(checkTokens(panel).failures).toEqual([]);
  });
  it("keeps material tokens opaque outside glass presets", () => {
    for (const [id, mode] of every) {
      const t = buildTokens(getPreset(id), mode);
      if (getPreset(id).glass) continue;
      expect(t["glass-blur"]).toBe("0px");
      expect(t["glass-bg"]).toBe(t.surface);
    }
  });
});

describe("glass compositing", () => {
  it("alpha-composites over the backdrop", () => {
    const [r] = over("rgb(255 255 255 / 0.5)", [0, 0, 0]);
    expect(r).toBeCloseTo(0.5, 2);
    expect(over("#000000", [1, 1, 1])).toEqual([0, 0, 0]);
  });
  it("fails text that only reads on the uncomposited colour", () => {
    const t = { canvas: "#000000", "glass-blur": "20px", "glass-ambient-1": "transparent", "glass-bg": "rgb(255 255 255 / 0.6)", "glass-bg-strong": "#000000",
      fg: "#ffffff", "fg-muted": "#ffffff", "fg-subtle": "#ffffff", link: "#ffffff", "sidebar-item-active-bg": "transparent", "sidebar-item-active-fg": "#000000" };
    expect(checkGlass(t).failures.length).toBeGreaterThan(0);
  });
});

describe("new preset behaviour", () => {
  it("falls back to Classic for unknown or removed preset ids", () => {
    expect(parseConfig({ preset: "sunset" }).preset).toBe("classic");
    expect(parseConfig({ preset: 7 }).preset).toBe("classic");
    expect(getPreset("sunset").id).toBe("classic");
  });
  it("accepts the ambient background", () => {
    const cfg = parseConfig({ preset: "crystal", background: { type: "ambient", glass: true } });
    expect(cfg.background.type).toBe("ambient");
    expect(backgroundCss(cfg.background)).toContain("--glass-ambient-1");
    expect(buildBootCache(cfg).dark.bg).toBe("ambient");
  });
  it("lists every preset in the pre-paint script", () => {
    const html = fs.readFileSync("index.html", "utf8");
    for (const list of html.match(/\(crystal\|[a-z|]+\)/g)!) expect(list.slice(1, -1).split("|").sort()).toEqual([...IDS].sort());
  });
  it.each(["#ffff00", "#0b0b0b", "#fdfdfd"])("keeps readable button ink with custom primary %s", (primary) => {
    for (const id of ["crystal", "noir", "volt", "orchid", "indigo"]) {
      for (const mode of presetModes(getPreset(id))) {
        const t = buildTokens(getPreset(id), mode, { primary });
        expect(contrastHex(t["fg-on-primary"], t.primary), `${id} ${mode}`).toBeGreaterThanOrEqual(4.5);
        expect(contrastHex(t["primary-border"], t.surface), `${id} ${mode}`).toBeGreaterThanOrEqual(3);
      }
    }
  });
  it("recolours the sidebar panel for a custom secondary", () => {
    const vars = buildOverrides("indigo", "light", { secondary: "#ffff00" });
    expect(contrastHex("#ffffff", vars["sidebar-custom"])).toBeGreaterThanOrEqual(7);
  });
});
