import { describe, it, expect } from "vitest";
import {
  THEME_STORAGE_KEY,
  DEFAULT_THEME_PREFERENCE,
  parseThemePreference,
  resolveTheme,
  readStoredThemePreference,
  writeStoredThemePreference,
  systemPrefersDark,
  applyResolvedTheme,
  THEME_COLOR_META,
} from "../theme";

function memoryStorage(initial: Record<string, string> = {}) {
  const data = { ...initial };
  return {
    data,
    getItem: (k: string) => (k in data ? data[k] : null),
    setItem: (k: string, v: string) => {
      data[k] = String(v);
    },
  };
}

describe("theme preference parsing", () => {
  it("accepts the three valid values", () => {
    expect(parseThemePreference("light")).toBe("light");
    expect(parseThemePreference("dark")).toBe("dark");
    expect(parseThemePreference("system")).toBe("system");
  });
  it("falls back to system for invalid, missing or tampered values", () => {
    for (const bad of [null, undefined, "", "Dark", "high-contrast", "<script>", 42, {}, "dark "]) {
      expect(parseThemePreference(bad)).toBe(DEFAULT_THEME_PREFERENCE);
    }
    expect(DEFAULT_THEME_PREFERENCE).toBe("system");
  });
});

describe("resolveTheme", () => {
  it("explicit preferences ignore the OS setting", () => {
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
  });
  it("system follows prefers-color-scheme", () => {
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
  });
});

describe("persistence", () => {
  it("round-trips a preference under the documented key", () => {
    const s = memoryStorage();
    writeStoredThemePreference("dark", s);
    expect(s.data[THEME_STORAGE_KEY]).toBe("dark");
    expect(readStoredThemePreference(s)).toBe("dark");
  });
  it("stores only the preference string (no other data)", () => {
    const s = memoryStorage();
    writeStoredThemePreference("light", s);
    expect(Object.keys(s.data)).toEqual([THEME_STORAGE_KEY]);
  });
  it("ignores an invalid stored value", () => {
    expect(readStoredThemePreference(memoryStorage({ [THEME_STORAGE_KEY]: "neon" }))).toBe("system");
  });
  it("never throws when storage is unavailable or throws", () => {
    const throwing = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    expect(readStoredThemePreference(throwing)).toBe("system");
    expect(() => writeStoredThemePreference("dark", throwing)).not.toThrow();
  });
});

describe("systemPrefersDark", () => {
  it("reads matchMedia", () => {
    expect(systemPrefersDark({ matchMedia: () => ({ matches: true }) } as any)).toBe(true);
    expect(systemPrefersDark({ matchMedia: () => ({ matches: false }) } as any)).toBe(false);
  });
  it("is false when matchMedia is missing or throws", () => {
    expect(systemPrefersDark({} as any)).toBe(false);
    expect(systemPrefersDark({ matchMedia: () => { throw new Error("x"); } } as any)).toBe(false);
  });
});

// Minimal fake Document: the unit tests run in a node environment (no jsdom dependency).
function fakeDocument() {
  const classes = new Set<string>();
  const attrs: Record<string, string> = {};
  const metas: Array<{ name: string; content: string }> = [];
  const doc = {
    documentElement: {
      style: { colorScheme: "" },
      setAttribute: (k: string, v: string) => { attrs[k] = v; },
      getAttribute: (k: string) => attrs[k] ?? null,
      classList: {
        toggle: (c: string, on?: boolean) => { if (on) classes.add(c); else classes.delete(c); },
        contains: (c: string) => classes.has(c),
      },
    },
    head: { appendChild: (m: { name: string; content: string }) => { metas.push(m); } },
    querySelector: (sel: string) => (sel === 'meta[name="theme-color"]' ? metas[0] ?? null : null),
    createElement: () => ({ name: "", content: "" }),
  };
  return { doc: doc as unknown as Document, classes, attrs, metas };
}

describe("applyResolvedTheme", () => {
  it("sets data-theme, the dark class, color-scheme and theme-color for dark", () => {
    const f = fakeDocument();
    applyResolvedTheme("dark", f.doc);
    expect(f.attrs["data-theme"]).toBe("dark");
    expect(f.classes.has("dark")).toBe(true);
    expect(f.doc.documentElement.style.colorScheme).toBe("dark");
    expect(f.metas[0].name).toBe("theme-color");
    expect(f.metas[0].content).toBe(THEME_COLOR_META.dark);
  });
  it("switches back to light and reuses the same meta tag", () => {
    const f = fakeDocument();
    applyResolvedTheme("dark", f.doc);
    applyResolvedTheme("light", f.doc);
    expect(f.attrs["data-theme"]).toBe("light");
    expect(f.classes.has("dark")).toBe(false);
    expect(f.doc.documentElement.style.colorScheme).toBe("light");
    expect(f.metas.length).toBe(1);
    expect(f.metas[0].content).toBe(THEME_COLOR_META.light);
  });
});
