import { describe, it, expect } from "vitest";
import { parseConfig, loadConfig, saveConfig, exportConfig, importConfig, DEFAULT_CONFIG, CONFIG_KEY } from "../config";
import { buildOverrides, adjustedForReadability } from "../customize";
import { backgroundCss, requiredScrim, effectiveScrim, worstCaseColors, scaledSize, validateImageFile, GRADIENTS, PATTERNS } from "../background";
import { buildTokens, variantNames, allTokenNames } from "../tokens";
import { PRESETS, presetModes, effectiveMode, getPreset } from "../presets";
import { contrastHex, parseColor, contrastRatio, composite } from "../color";

const mem = (init: Record<string, string> = {}) => {
  const data = { ...init };
  return { data, getItem: (k: string) => data[k] ?? null, setItem: (k: string, v: string) => void (data[k] = v) };
};

describe("theme config", () => {
  it("migrates the v1 mode string", () => {
    expect(loadConfig(mem({ "mantraassist-theme": "dark" }))).toEqual({ ...DEFAULT_CONFIG, mode: "dark" });
    expect(loadConfig(mem({ "mantraassist-theme": "junk" })).mode).toBe("system");
    expect(loadConfig(mem())).toEqual(DEFAULT_CONFIG);
  });
  it("survives corrupt or throwing storage", () => {
    expect(loadConfig(mem({ [CONFIG_KEY]: "{nope" }))).toEqual(DEFAULT_CONFIG);
    expect(loadConfig({ getItem: () => { throw new Error("blocked"); }, setItem: () => {} })).toEqual(DEFAULT_CONFIG);
    expect(() => saveConfig(DEFAULT_CONFIG, { getItem: () => null, setItem: () => { throw new Error("full"); } })).not.toThrow();
  });
  it("rejects invalid fields one by one", () => {
    const c = parseConfig({ mode: "x", preset: "nope", primary: "red", secondary: "#ABC", background: { type: "gradient", value: "a);x", blur: 999, dim: -4, glass: "yes" } });
    expect(c).toEqual({ version: 2, mode: "system", preset: "classic", secondary: "#aabbcc", background: { type: "none", blur: 24, dim: 0, glass: false } });
    expect(parseConfig({ background: { type: "color", value: "url(x)" } }).background.type).toBe("none");
  });
  it("round-trips export/import and refuses foreign files", () => {
    const cfg = parseConfig({ preset: "mint", primary: "#123456", background: { type: "pattern", value: "dots", dim: 10 } });
    expect(importConfig(exportConfig(cfg))).toEqual(cfg);
    expect(importConfig("{}")).toBeNull();
    expect(importConfig("not json")).toBeNull();
    expect(importConfig(exportConfig(parseConfig({ background: { type: "image" } })))!.background.type).toBe("none");
  });
});

describe("presets", () => {
  it("define every core token in each supported mode", () => {
    for (const p of PRESETS) for (const mode of presetModes(p)) {
      const t = buildTokens(p, mode);
      for (const name of allTokenNames()) expect(t[name], `${p.id}/${mode}/${name}`).toBeDefined();
    }
  });
  it("layer surfaces instead of using one tone", () => {
    for (const p of PRESETS.filter((x) => x.modes.dark)) {
      const t = buildTokens(p, "dark");
      expect(new Set([t.canvas, t["surface-subtle"], t.surface, t["surface-raised"], t["surface-overlay"]]).size).toBe(5);
    }
  });
  it("falls back to a supported mode", () => {
    expect(effectiveMode(getPreset("midnight"), "light")).toBe("dark");
    expect(getPreset("unknown").id).toBe("classic");
  });
});

describe("custom colours", () => {
  const extremes = ["#ffff00", "#fdfdfd", "#050505", "#39ff14", "#ff00ff"];
  it("never produces unreadable primary, link or text-on-primary", () => {
    for (const p of PRESETS) for (const mode of presetModes(p)) for (const primary of extremes) {
      const t = buildTokens(p, mode, { primary });
      expect(contrastHex(t["fg-on-primary"], t.primary), `${p.id} ${mode} ${primary} on-primary`).toBeGreaterThanOrEqual(4.5);
      expect(contrastHex(t.link, t.surface), `${p.id} ${mode} ${primary} link`).toBeGreaterThanOrEqual(4.5);
      expect(contrastHex(t["brand-fg"], t.surface), `${p.id} ${mode} ${primary} brand text`).toBeGreaterThanOrEqual(4.5);
    }
  });
  it("keeps the focal family readable with an extreme secondary", () => {
    for (const p of PRESETS) for (const mode of presetModes(p)) for (const secondary of extremes) {
      const t = buildTokens(p, mode, { secondary });
      expect(contrastHex(t["fg-on-secondary"], t.secondary)).toBeGreaterThanOrEqual(4.5);
    }
  });
  it("only emits what changed, and points Classic variants at the new base", () => {
    expect(buildOverrides("classic", "light", {})).toEqual({});
    const o = buildOverrides("classic", "light", { primary: "#047a5a" });
    expect(o.primary).toBe("#047a5a");
    expect(o.canvas).toBeUndefined();
    const changed = variantNames().filter(([, base]) => o[base] !== undefined);
    expect(changed.length).toBeGreaterThan(0);
    for (const [v, base] of changed) expect(o[v]).toBe(`var(--${base})`);
  });
  it("flags colours that need adjusting", () => {
    expect(adjustedForReadability("classic", "light", "#ffff00")).toBe(true);
    expect(adjustedForReadability("classic", "light", "#1d4ed8")).toBe(false);
  });
});

describe("backgrounds", () => {
  it("builds CSS for every curated option", () => {
    for (const g of GRADIENTS) expect(backgroundCss({ type: "gradient", value: g.id, blur: 0, dim: 0, glass: false })).toContain("linear-gradient");
    for (const p of PATTERNS) expect(backgroundCss({ type: "pattern", value: p.id, blur: 0, dim: 0, glass: false })).toBeTruthy();
    expect(backgroundCss({ type: "none", blur: 0, dim: 0, glass: false })).toBeNull();
  });
  it("chooses a scrim that keeps canvas text at 4.5:1 over black and white images", () => {
    for (const p of PRESETS) for (const mode of presetModes(p)) {
      const t = buildTokens(p, mode);
      const bg = { type: "image" as const, blur: 0, dim: 0, glass: false };
      const a = effectiveScrim(bg, t);
      for (const under of worstCaseColors(bg, t.canvas, t["line-strong"])) {
        const mixed = composite({ rgb: parseColor(t.canvas)!.rgb, alpha: a }, parseColor(under)!.rgb);
        // Glass presets put muted text on a translucent panel over that backdrop.
        const bgRgb = p.glass ? composite(parseColor(t["glass-bg"])!, mixed) : mixed;
        expect(contrastRatio(parseColor(t[p.glass ? "fg-muted" : "fg-secondary"])!.rgb, bgRgb), `${p.id} ${mode} ${under}`).toBeGreaterThanOrEqual(4.45);
      }
    }
    expect(requiredScrim("#000000", "#ffffff", ["#ffffff"])).toBe(0);
  });
  it("validates and downsizes uploads", () => {
    expect(validateImageFile({ type: "image/gif", size: 10 })).toMatch(/PNG/);
    expect(validateImageFile({ type: "image/png", size: 6 * 1024 * 1024 })).toMatch(/5 MB/);
    expect(validateImageFile({ type: "image/webp", size: 100 })).toBeNull();
    expect(scaledSize(4000, 3000)).toEqual({ width: 1920, height: 1440 });
    expect(scaledSize(800, 600)).toEqual({ width: 800, height: 600 });
  });
});
