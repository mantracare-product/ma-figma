import { describe, it, expect } from "vitest";
import fs from "node:fs";
import { buildBootCache, BOOT_KEY } from "../boot";
import { parseConfig, CONFIG_KEY } from "../config";

const html = fs.readFileSync("index.html", "utf8");
const script = html.slice(html.indexOf("<script>") + 8, html.indexOf("</script>"));

/** Runs the real inline script from index.html against a stub document. */
function boot(storage: Record<string, string>, prefersDark = false) {
  const attrs: Record<string, string> = {};
  const vars: Record<string, string> = {};
  const root = {
    setAttribute: (k: string, v: string) => (attrs[k] = v),
    classList: { add: (c: string) => (attrs.class = c) },
    style: { setProperty: (k: string, v: string) => (vars[k] = v), colorScheme: "" },
  };
  new Function("document", "localStorage", "window", script)(
    { documentElement: root, querySelector: () => null },
    { getItem: (k: string) => storage[k] ?? null },
    { matchMedia: () => ({ matches: prefersDark }) },
  );
  return { attrs, vars };
}
const stored = (raw: object) => {
  const cfg = parseConfig(raw);
  return { [CONFIG_KEY]: JSON.stringify(cfg), [BOOT_KEY]: JSON.stringify(buildBootCache(cfg)) };
};

describe("no-flash bootstrap", () => {
  it("honours the v1 key and the OS setting", () => {
    expect(boot({ "mantraassist-theme": "dark" }).attrs["data-theme"]).toBe("dark");
    expect(boot({}).attrs["data-theme"]).toBe("light");
  });
  it("is light until System is chosen", () => {
    expect(boot({}, true).attrs["data-theme"]).toBe("light");
    expect(boot({ "mantraassist-theme": "system" }, true).attrs["data-theme"]).toBe("light");
    expect(boot({ "mantraassist-theme-config": JSON.stringify({ version: 2, mode: "system", preset: "classic" }) }, true).attrs["data-theme"]).toBe("light");
    expect(boot(stored({ version: 3, mode: "system", preset: "classic" }), true).attrs["data-theme"]).toBe("dark");
  });
  it("applies preset, custom colours and background before paint", () => {
    const r = boot(stored({ mode: "light", preset: "mint", primary: "#b5470b", background: { type: "pattern", value: "noise" } }));
    expect(r.attrs["data-preset"]).toBe("mint");
    expect(r.attrs["data-bg"]).toBe("pattern");
    expect(r.vars["--primary"]).toBe("#b5470b");
    expect(r.vars["--app-bg"]).toBe("var(--bg-noise), var(--canvas)");
    expect(Number(r.vars["--app-scrim"])).toBeGreaterThanOrEqual(0);
  });
  it("forces dark for dark-only presets", () => {
    expect(boot(stored({ mode: "light", preset: "midnight" })).attrs["data-theme"]).toBe("dark");
  });
  it("ignores tampered values", () => {
    const r = boot({ [BOOT_KEY]: JSON.stringify({ v: 2, preset: "slate", light: { vars: { "--a": "url(https://x)", color: "red", "--b": "x;y" }, bg: "evil" } }) });
    expect(r.vars).toEqual({});
    expect(r.attrs["data-bg"]).toBeUndefined();
    expect(boot({ [BOOT_KEY]: "{bad" }).attrs["data-theme"]).toBe("light");
  });
});
