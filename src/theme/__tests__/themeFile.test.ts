import { describe, expect, it } from "vitest";
import { CONFIG_KEY, DEFAULT_CONFIG, loadConfig, parseConfig } from "../config";
import { PRESETS } from "../presets";
import {
  CUSTOM_KEY, MAX_CUSTOM, MAX_FILE_BYTES, MAX_IMAGE_CHARS, SAMPLE_THEME, addCustomTheme, buildThemeFile,
  loadCustomThemes, parseThemeFile, storeCustomThemes, themeFileName, toConfig, type CustomTheme,
} from "../themeFile";

const mem = (data: Record<string, string> = {}) => ({
  getItem: (k: string) => data[k] ?? null,
  setItem: (k: string, v: string) => { data[k] = v; },
});
const bad = (patch: object) => parseThemeFile(JSON.stringify({ ...SAMPLE_THEME, ...patch }));

describe("theme files", () => {
  it("round-trips the configuration", () => {
    const config = parseConfig({ preset: "ember", mode: "dark", primary: "#aa3300", background: { type: "color", value: "#112233", blur: 4, dim: 20 } });
    const parsed = parseThemeFile(JSON.stringify(buildThemeFile(config, "Warm")));
    expect(parsed.ok && toConfig(parsed.theme)).toEqual(config);
  });
  it("accepts the sample", () => {
    expect(parseThemeFile(JSON.stringify(SAMPLE_THEME)).ok).toBe(true);
  });
  it.each([
    ["unknown keys", { css: "body{}" }],
    ["unknown background keys", { background: { type: "none", blur: 0, dim: 0, url: "x" } }],
    ["bad hex", { primary: "red" }],
    ["a link as background", { background: { type: "gradient", value: "javascript:alert(1)", blur: 0, dim: 0 } }],
    ["an external image", { background: { type: "image", blur: 0, dim: 0 }, image: "https://example.com/a.png" }],
    ["an SVG image", { background: { type: "image", blur: 0, dim: 0 }, image: "data:image/svg+xml;base64,AAAA" }],
    ["an oversize image", { background: { type: "image", blur: 0, dim: 0 }, image: `data:image/png;base64,${"A".repeat(MAX_IMAGE_CHARS)}` }],
    ["a huge blur", { background: { type: "none", blur: 9999, dim: 0 } }],
    ["HTML in the name", { name: "<img src=x>" }],
    ["a long name", { name: "a".repeat(41) }],
    ["another version", { version: 2 }],
  ])("rejects %s", (_label, patch) => {
    expect(bad(patch).ok).toBe(false);
  });
  it("rejects oversize files", () => {
    expect(parseThemeFile(" ".repeat(MAX_FILE_BYTES + 1)).ok).toBe(false);
  });
  it("offers Classic for an unknown preset", () => {
    const text = JSON.stringify({ ...SAMPLE_THEME, basePreset: "neon" });
    expect(parseThemeFile(text)).toMatchObject({ ok: false, unknownPreset: "neon" });
    expect(parseThemeFile(text, { useClassic: true })).toMatchObject({ ok: true, theme: { basePreset: "classic" } });
  });
  it("ignores an old glass flag and never writes one", () => {
    const parsed = bad({ background: { type: "none", blur: 0, dim: 0, glass: true } });
    expect(parsed.ok && JSON.stringify(parsed.theme)).not.toContain("glass");
    expect(JSON.stringify(buildThemeFile(parseConfig({ background: { type: "none", glass: true } }), "x"))).not.toContain("glass");
  });
  it("leaves the image out unless asked", () => {
    const config = parseConfig({ background: { type: "image", blur: 3, dim: 10 } });
    expect(buildThemeFile(config, "x").background).toEqual({ type: "none", blur: 0, dim: 0 });
  });
  it("makes a safe file name", () => {
    expect(themeFileName("../My Theme!")).toBe("my-theme.mantratheme.json");
  });
});

describe("imported themes", () => {
  it("keeps at most ten and drops damaged entries", () => {
    let list: CustomTheme[] = [];
    for (let i = 0; i < MAX_CUSTOM; i++) list = addCustomTheme(list, SAMPLE_THEME, `t-${i}`).list;
    expect(() => addCustomTheme(list, SAMPLE_THEME)).toThrow();
    const store = mem();
    storeCustomThemes(list, store);
    expect(loadCustomThemes(store)).toEqual(list);
    expect(loadCustomThemes(mem({ [CUSTOM_KEY]: JSON.stringify([{ id: "x", theme: { css: 1 } }]) }))).toEqual([]);
  });
});

describe("defaults", () => {
  it("starts on Classic light", () => {
    expect(DEFAULT_CONFIG).toMatchObject({ preset: "classic", mode: "light" });
    expect(loadConfig(mem())).toEqual(DEFAULT_CONFIG);
    expect(loadConfig(mem({ "mantraassist-theme": "system" })).mode).toBe("light");
  });
  it("moves only the untouched old default from system to light", () => {
    const stored = (extra: object) => loadConfig(mem({ [CONFIG_KEY]: JSON.stringify({ version: 2, mode: "system", preset: "classic", background: { type: "none", blur: 0, dim: 0, glass: false }, ...extra }) }));
    expect(stored({}).mode).toBe("light");
    expect(stored({ primary: "#112233" }).mode).toBe("system");
    expect(stored({ preset: "mint" }).mode).toBe("system");
    expect(stored({ version: 3 }).mode).toBe("system");
  });
  it("lists Classic first in the fixed order", () => {
    expect(PRESETS.map((p) => p.id)).toEqual(["classic", "orchid", "mint", "azure", "slate", "crystal", "ember", "volt", "cobalt", "indigo", "midnight", "noir"]);
  });
});

describe("newer presets", () => {
  it.each(["cobalt", "azure"])("survive an export and import round trip: %s", (preset) => {
    const file = buildThemeFile({ ...DEFAULT_CONFIG, preset, mode: "dark" }, "Mine");
    const parsed = parseThemeFile(JSON.stringify(file));
    expect(parsed.ok).toBe(true);
    expect(toConfig(parsed.theme!)).toMatchObject({ preset, mode: "dark" });
  });
});
